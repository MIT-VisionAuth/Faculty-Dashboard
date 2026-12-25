-- VisionAuth faculty tables. Review it, then run once in Supabase > SQL Editor.
-- Assumes students(prn text, full_name, college_email, division, batch, dataset_status)
-- and the storage bucket 'student-photos' from your registration portal.

create or replace function public.is_faculty() returns boolean language sql stable as
$$ select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'faculty' $$;

create table if not exists public.faculty_subjects (
  faculty_id uuid not null references auth.users(id), subject_id text not null, code text, name text not null,
  short_name text, type text default 'Theory', division text not null, batch text,
  primary key (faculty_id, subject_id));

create table if not exists public.faculty_timetable (
  faculty_id uuid not null, subject_id text not null, weekday int not null check (weekday between 1 and 6),
  start_time time not null, end_time time not null, room text,
  primary key (faculty_id, weekday, start_time),
  foreign key (faculty_id, subject_id) references public.faculty_subjects);

create table if not exists public.attendance_sessions (
  id text primary key, faculty_id uuid not null default auth.uid(), subject_id text not null, day date not null,
  start_time time not null, end_time time, room text, finalized boolean not null default false,
  method text, reason text, updated_at timestamptz not null default now(),
  unique (subject_id, day, start_time, faculty_id));

create table if not exists public.attendance_records (
  session_id text not null references public.attendance_sessions(id) on delete cascade,
  prn text not null, status text not null check (status in ('present','absent','leave')),
  primary key (session_id, prn));

alter table public.faculty_subjects enable row level security;
alter table public.faculty_timetable enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;

create policy "own subjects" on public.faculty_subjects for select using (is_faculty() and faculty_id = auth.uid());
create policy "own timetable" on public.faculty_timetable for select using (is_faculty() and faculty_id = auth.uid());
create policy "own sessions" on public.attendance_sessions for all
  using (is_faculty() and faculty_id = auth.uid()) with check (is_faculty() and faculty_id = auth.uid());
create policy "own records" on public.attendance_records for all
  using (is_faculty() and exists (select 1 from public.attendance_sessions s where s.id = session_id and s.faculty_id = auth.uid()))
  with check (is_faculty() and exists (select 1 from public.attendance_sessions s where s.id = session_id and s.faculty_id = auth.uid()));

-- Faculty can read only the students of their own classes.
create or replace function public.teaches(p_division text, p_batch text) returns boolean
language sql stable security definer set search_path = public as
$$ select is_faculty() and exists (select 1 from faculty_subjects f
   where f.faculty_id = auth.uid() and f.division = p_division and (f.batch is null or f.batch = p_batch)) $$;

create policy "faculty read class" on public.students for select using (teaches(division::text, batch::text));
create policy "faculty read class photos" on storage.objects for select using (
  bucket_id = 'student-photos' and exists (select 1 from public.students s
    where s.prn::text = (storage.foldername(objects.name))[1] and teaches(s.division::text, s.batch::text)));

-- Saves a session and its marks together.
create or replace function public.save_attendance(p_session jsonb, p_marks jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  insert into attendance_sessions (id, subject_id, day, start_time, end_time, room, finalized, method, reason)
  values (auth.uid()::text || '|' || (p_session->>'id'), p_session->>'subject_id', (p_session->>'day')::date,
          (p_session->>'start_time')::time, (p_session->>'end_time')::time, p_session->>'room',
          (p_session->>'finalized')::boolean, p_session->>'method', p_session->>'reason')
  on conflict (subject_id, day, start_time, faculty_id) do update
    set finalized = excluded.finalized, method = excluded.method, reason = excluded.reason, updated_at = now();
  insert into attendance_records (session_id, prn, status)
  select s.id, m.key, m.value from attendance_sessions s, jsonb_each_text(p_marks) m
  where s.faculty_id = auth.uid() and s.subject_id = p_session->>'subject_id'
    and s.day = (p_session->>'day')::date and s.start_time = (p_session->>'start_time')::time
  on conflict (session_id, prn) do update set status = excluded.status;
end $$;

-- Lets faculty change only the dataset status, nothing else in the student row.
-- Check that 'Approved' and 'Needs Action' are values your dataset_status column accepts.
create or replace function public.faculty_set_dataset_status(p_prn text, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_status not in ('Approved', 'Needs Action') then raise exception 'Invalid status'; end if;
  update students set dataset_status = p_status where prn::text = p_prn and teaches(division::text, batch::text);
  if not found then raise exception 'Not your student'; end if;
end $$;

-- SETUP (edit, then run):
-- 1) Give a user the faculty role (they must sign in again afterwards):
--    update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"faculty"}' where email = 'teacher@example.edu';
-- 2) Assign a class (division and batch must match the values in students):
--    insert into faculty_subjects (faculty_id, subject_id, code, name, short_name, division, batch)
--    select id, 'daa', 'AI301', 'Design and Analysis of Algorithms', 'DAA', 'A', null from auth.users where email = 'teacher@example.edu';
-- 3) Add timetable slots (weekday 1 = Monday):
--    insert into faculty_timetable select id, 'daa', 1, '10:30', '11:25', 'E-522' from auth.users where email = 'teacher@example.edu';
