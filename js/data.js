/* Single data layer. Demo data is FICTIONAL and kept in localStorage.
   To connect a backend, replace load/save and the actions below with API calls. */
import { summarize, band } from './calc.js';
import { addDays, todayISO, fromISO } from './calendar.js';
import { sb, check } from './api.js';

const KEY = 'va.faculty.v2';
export const demo = window.VISIONAUTH_CONFIG.demoMode;
export const HOLIDAYS = { '01-26': 'Republic Day', '08-15': 'Independence Day', '10-02': 'Gandhi Jayanti', '12-25': 'Christmas' };
export const holiday = date => HOLIDAYS[date.slice(5)];
export let ME = { name: 'Faculty SS', first: 'Professor', email: 'faculty.ss@example.edu', department: 'CSE (AIML)', designation: 'Assistant Professor',
  context: ['Third Year', 'CSE (AIML)', 'Division A', 'Batch A3'] };
export let SUBJECTS = [
  { id: 'daa', code: 'DEMO-AI301', name: 'Design and Analysis of Algorithms', short: 'DAA', type: 'Theory' },
  { id: 'daal', code: 'DEMO-AI311', name: 'DAA Laboratory', short: 'DAA Lab', type: 'Practical' }
];
export let TIMETABLE = { // weekday -> [subject, start, end, room]
  1: [['daa', '10:30', '11:25', 'E-522']],
  2: [['daal', '13:15', '15:05', 'E324']],
  5: [['daa', '10:30', '11:25', 'E-522']]
};
const NAMES = ['Aarav Kulkarni', 'Aditi Sharma', 'Akash Pawar', 'Ananya Iyer', 'Arjun Mehta', 'Bhavna Shinde', 'Chinmay Joshi', 'Diya Nair', 'Eshan Gupta', 'Farhan Shaikh', 'Gauri Deshmukh', 'Harsh Jadhav', 'Isha Kapoor', 'Jay More', 'Kavya Reddy', 'Kunal Bhosale', 'Manasi Gokhale', 'Neel Sawant', 'Ojas Kale', 'Pooja Chavan', 'Pranav Rane', 'Riya Thakur', 'Rohan Salunkhe', 'Sakshi Wagh', 'Sanika Phadke', 'Tanmay Dixit', 'Tanvi Mane', 'Uday Gaikwad', 'Vedant Apte', 'Zoya Khan'];

export const sessionId = (date, subjectId, start) => `${date}|${subjectId}|${start}`;
export const weekday = date => fromISO(date).getDay();

function seed() {
  const students = NAMES.map((name, i) => ({
    prn: `DEMO-2025-${String(i + 1).padStart(3, '0')}`, roll: i + 1, name,
    email: `${name.toLowerCase().replace(' ', '.')}@example.edu`,
    dataset: { status: [4, 17].includes(i) ? 'under_review' : i === 22 ? 'not_submitted' : i === 11 ? 'needs_action' : 'approved', reason: i === 11 ? 'Left profile photo is blurred.' : '' }
  }));
  const sessions = [], today = todayISO();
  for (let back = 84; back >= 1; back--) {
    const date = addDays(today, -back);
    (holiday(date) ? [] : TIMETABLE[weekday(date)] || []).forEach(([subjectId, start, end, room]) => {
      const n = sessions.length;
      const marks = Object.fromEntries(students.map((s, i) => [s.prn, (i * 13 + n * 7) % (i % 9 === 3 ? 3 : 11) === 0 ? 'absent' : 'present']));
      sessions.push({ id: sessionId(date, subjectId, start), date, start, end, room, subjectId, marks, finalized: true, method: 'Face' });
    });
  }
  const absences = prn => sessions.filter(s => s.marks[prn] === 'absent').reverse();
  const request = (n, i, type, text) => ({ id: `REQ-${n}`, prn: students[i].prn, type, sessionId: absences(students[i].prn)[0]?.id, text, status: 'submitted', remark: '', date: addDays(today, -n % 3) });
  return {
    students, sessions,
    requests: [request(101, 3, 'correction', 'I was present but my face was not detected.'), request(102, 12, 'leave', 'I was representing the college in a competition.'), request(103, 21, 'correction', 'I sat in the last row.')],
    notices: [], audit: [], notes: {}, read: false,
    policy: { threshold: 75, warningMargin: 5, leavePolicy: 'exclude' }
  };
}

export let db;
export function save() {
  if (!demo) return; // real records are never stored in the browser
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage unavailable: kept for this tab only */ }
}

/** Demo: browser data. Live: everything is read from Supabase (see supabase-faculty.sql). */
export async function init() {
  if (demo) {
    try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { db = seed(); }
    return;
  }
  const user = check(await sb.auth.getUser(), 'Account').user;
  const classes = check(await sb.from('faculty_subjects').select('*'), 'Reading faculty_subjects');
  if (!classes.length) throw new Error('No subject is assigned to this faculty account. Add a row in faculty_subjects.');
  SUBJECTS = classes.map(c => ({ id: c.subject_id, code: c.code, name: c.name, short: c.short_name || c.name, type: c.type }));
  const slots = check(await sb.from('faculty_timetable').select('*').order('start_time'), 'Reading faculty_timetable');
  TIMETABLE = {};
  slots.forEach(t => (TIMETABLE[t.weekday] ||= []).push([t.subject_id, t.start_time.slice(0, 5), t.end_time.slice(0, 5), t.room || '']));
  const rows = check(await sb.from('students').select('prn, full_name, college_email, division, batch, dataset_status').order('prn'), 'Reading students');
  const mine = rows.filter(r => classes.some(c => c.division === r.division && (!c.batch || c.batch === r.batch)));
  const status = v => ({ approved: 'approved', needsaction: 'needs_action' })[String(v || '').toLowerCase().replace(/[^a-z]/g, '')] || 'under_review';
  const sessions = check(await sb.from('attendance_sessions').select('*, attendance_records(prn, status)').limit(1000), 'Reading attendance');
  ME = { name: user.user_metadata?.full_name || user.email, first: (user.user_metadata?.full_name || 'Professor').split(' ')[0], email: user.email,
    department: '—', designation: 'Faculty', context: [...new Set(classes.map(c => `Division ${c.division}${c.batch ? ` · ${c.batch}` : ''}`))] };
  db = {
    students: mine.map((r, i) => ({ prn: r.prn, roll: i + 1, name: r.full_name, email: r.college_email, dataset: { status: status(r.dataset_status), reason: '' } })),
    sessions: sessions.map(s => ({ id: sessionId(s.day, s.subject_id, s.start_time.slice(0, 5)), subjectId: s.subject_id, date: s.day, start: s.start_time.slice(0, 5), end: s.end_time?.slice(0, 5) || '', room: s.room || '',
      finalized: s.finalized, method: s.method, marks: Object.fromEntries(s.attendance_records.map(r => [r.prn, r.status])) })),
    requests: [], notices: [], audit: [], notes: {}, policy: { threshold: 75, warningMargin: 5, leavePolicy: 'exclude' }
  };
}
export function reset() { db = seed(); save(); }
export function log(text) { db.audit.unshift({ at: Date.now(), text }); db.audit.length = Math.min(db.audit.length, 100); }

export const subject = id => SUBJECTS.find(s => s.id === id);
export const student = prn => db.students.find(s => s.prn === prn);
export const sorted = () => [...db.sessions].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));

/** Uses the same rules as the student portal (calc.js). */
export function stats(prn, subjectId) {
  const list = db.sessions.filter(s => s.marks[prn] && (!subjectId || s.subjectId === subjectId))
    .map(s => ({ status: s.marks[prn], finalized: s.finalized }));
  const r = summarize(list, db.policy.leavePolicy);
  return { ...r, band: band(r.percent, db.policy.threshold, db.policy.warningMargin) };
}
export function classPercent(sessions) {
  const all = sessions.flatMap(s => Object.values(s.marks).map(status => ({ status, finalized: s.finalized })));
  return summarize(all, db.policy.leavePolicy).percent;
}
export const count = (s, status) => Object.values(s.marks).filter(v => v === status).length;
export const pending = () => ({
  requests: db.requests.filter(r => r.status === 'submitted'),
  datasets: db.students.filter(s => s.dataset.status === 'under_review'),
  drafts: db.sessions.filter(s => !s.finalized)
});

export async function saveSession(session, reason) {
  if (!demo) check(await sb.rpc('save_attendance', { p_session: {
    id: session.id, subject_id: session.subjectId, day: session.date, start_time: session.start, end_time: session.end || null,
    room: session.room, finalized: session.finalized, method: session.method, reason: reason || null }, p_marks: session.marks }), 'Saving attendance');
  const i = db.sessions.findIndex(s => s.id === session.id);
  if (i < 0) db.sessions.push(session); else db.sessions[i] = session;
  log(`${session.finalized ? 'Finalised' : 'Saved draft'}: ${subject(session.subjectId).name}, ${session.date} ${session.start}${reason ? ` (${reason})` : ''}`);
  save();
}
export function decide(id, approve, remark) {
  const r = db.requests.find(x => x.id === id);
  if (!r || r.status !== 'submitted') return;
  r.status = approve ? 'approved' : 'rejected'; r.remark = remark;
  const s = db.sessions.find(x => x.id === r.sessionId);
  if (approve && s) s.marks[r.prn] = r.type === 'leave' ? 'leave' : 'present';
  log(`Request ${r.id} ${r.status} for ${student(r.prn).name}`);
  save();
}
export async function reviewDataset(prn, approve, reason) {
  if (!demo) check(await sb.rpc('faculty_set_dataset_status', { p_prn: prn, p_status: approve ? 'Approved' : 'Needs Action' }), 'Saving review');
  const s = student(prn);
  s.dataset = { status: approve ? 'approved' : 'needs_action', reason: approve ? '' : reason };
  log(`Face dataset ${approve ? 'approved' : 'returned'}: ${s.name}`);
  save();
}
