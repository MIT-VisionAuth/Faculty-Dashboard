import { PERIODS } from './periods.js';
/* Single data layer. Demo data is FICTIONAL and kept in localStorage.
   To connect a backend, replace load/save and the actions below with API calls. */
import { addDays, todayISO, fromISO } from './calendar.js';
import { sb, check } from './api.js';

const KEY = 'va.faculty.v6';
export const demo = window.VISIONAUTH_CONFIG.demoMode;
export const HOLIDAYS = { '01-26': 'Republic Day', '08-15': 'Independence Day', '10-02': 'Gandhi Jayanti', '12-25': 'Christmas' };
export const holiday = date => HOLIDAYS[date.slice(5)];
const DEPARTMENT = 'Computer Science and Engineering (Artificial Intelligence and Machine Learning)';
export let ME = { name: 'Dr. Anjali Deshpande', first: 'Dr. Deshpande', email: 'anjali.deshpande@example.edu', department: DEPARTMENT, designation: 'Assistant Professor' };
export let SUBJECTS = [
  { id: 'fy1', code: 'DEMO-FY101', name: 'Engineering Mathematics I', short: 'EM', type: 'Theory', year: 'FY', dept: 'CSE(AIML)', division: 'A' },
  { id: 'fy2', code: 'DEMO-FY102', name: 'Programming in C', short: 'PC', type: 'Theory', year: 'FY', dept: 'CSE(AIML)', division: 'A' },
  { id: 'fy3', code: 'DEMO-FY103', name: 'Engineering Physics', short: 'PHY', type: 'Theory', year: 'FY', dept: 'CSE(AIML)', division: 'A' },
  { id: 'sy1', code: 'DEMO-AI201', name: 'Data Structures', short: 'DS', type: 'Theory', year: 'SY', dept: 'CSE(AIML)', division: 'A' },
  { id: 'sy2', code: 'DEMO-AI202', name: 'Discrete Mathematics', short: 'DM', type: 'Theory', year: 'SY', dept: 'CSE(AIML)', division: 'A' },
  { id: 'sy3', code: 'DEMO-AI203', name: 'Object Oriented Programming', short: 'OOP', type: 'Theory', year: 'SY', dept: 'CSE(AIML)', division: 'A' },
  { id: 'daa', code: 'DEMO-AI301', name: 'Design and Analysis of Algorithms', short: 'DAA', type: 'Theory', year: 'TY', dept: 'CSE(AIML)', division: 'A' },
  { id: 'ml', code: 'DEMO-AI302', name: 'Machine Learning', short: 'ML', type: 'Theory', year: 'TY', dept: 'CSE(AIML)', division: 'A' },
  { id: 'cn', code: 'DEMO-AI303', name: 'Computer Networks', short: 'CN', type: 'Theory', year: 'TY', dept: 'CSE(AIML)', division: 'A' },
  { id: 'ly1', code: 'DEMO-AI401', name: 'Deep Learning', short: 'DL', type: 'Theory', year: 'LY', dept: 'CSE(AIML)', division: 'A' },
  { id: 'ly2', code: 'DEMO-AI402', name: 'Natural Language Processing', short: 'NLP', type: 'Theory', year: 'LY', dept: 'CSE(AIML)', division: 'A' },
  { id: 'ly3', code: 'DEMO-AI403', name: 'Cloud Computing', short: 'CC', type: 'Theory', year: 'LY', dept: 'CSE(AIML)', division: 'A' }
];
export let TIMETABLE = { // weekday -> [subject, start, end, room]
  1: [['daa', '10:30', '11:25', 'E-522'], ['sy1', '13:15', '14:10', 'E-418'], ['fy1', '15:10', '16:00', 'E-101']],
  2: [['ml', '09:25', '10:20', 'E-518'], ['ly1', '13:15', '14:10', 'E-618']],
  3: [['cn', '08:30', '09:25', 'E-520'], ['sy2', '10:30', '11:25', 'E-418'], ['fy2', '14:10', '15:05', 'E-102']],
  4: [['daa', '08:30', '09:25', 'E-522'], ['ly2', '12:20', '13:15', 'E-618'], ['sy3', '15:10', '16:00', 'E-420']],
  5: [['ml', '10:30', '11:25', 'E-518'], ['fy3', '13:15', '14:10', 'E-103'], ['ly3', '14:10', '15:05', 'E-620']],
  6: [['cn', '09:25', '10:20', 'E-520']]
};
const NAMES = ['Aarav Kulkarni', 'Aditi Sharma', 'Akash Pawar', 'Ananya Iyer', 'Arjun Mehta', 'Bhavna Shinde', 'Chinmay Joshi', 'Diya Nair', 'Eshan Gupta', 'Farhan Shaikh', 'Gauri Deshmukh', 'Harsh Jadhav', 'Isha Kapoor', 'Jay More', 'Kavya Reddy', 'Kunal Bhosale', 'Manasi Gokhale', 'Neel Sawant', 'Ojas Kale', 'Pooja Chavan', 'Pranav Rane', 'Riya Thakur', 'Rohan Salunkhe', 'Sakshi Wagh', 'Sanika Phadke', 'Tanmay Dixit', 'Tanvi Mane', 'Uday Gaikwad', 'Vedant Apte', 'Zoya Khan'];

export const sessionId = (date, subjectId, start) => `${date}|${subjectId}|${start}`;
export const weekday = date => fromISO(date).getDay();
/* A session can be edited for 36 hours from the time it was taken. */
export const editable = s => Date.now() - Date.parse(s.takenAt) < 36 * 3600e3;
export const isExtra = s => s.extra ?? !(TIMETABLE[weekday(s.date)] || []).some(x => x[0] === s.subjectId && x[1] === s.start);
export const inClass = (s, c) => s.division === c.division && s.year === c.year && s.dept === c.dept && (!c.batch || s.batch === c.batch);
export const roster = id => db.students.filter(s => inClass(s, subject(id)));
export const classLabel = c => `${c.year ? `${c.year} · ` : ''}Division ${c.division}${c.batch ? ` · Batch ${c.batch}` : ''}`;

function seed() {
  const students = NAMES.map((name, i) => ({
    prn: `DEMO-2025-${String(i + 1).padStart(3, '0')}`, roll: i + 1, name, year: ['FY', 'SY', 'TY', 'LY'][i % 4], dept: 'CSE(AIML)', division: 'A', batch: `A${1 + (i % 3)}`,
    email: `${name.toLowerCase().replace(' ', '.')}@example.edu`
  }));
  const sessions = [], today = todayISO();
  for (let back = 84; back >= 1; back--) {
    const date = addDays(today, -back);
    (holiday(date) ? [] : TIMETABLE[weekday(date)] || []).forEach(([subjectId, start, end, room]) => {
      const n = sessions.length;
      const marks = {}, notes = {};
      students.forEach((s, i) => {
        if (!inClass(s, SUBJECTS.find(c => c.id === subjectId))) return;
        marks[s.prn] = (i * 13 + n * 7) % (i % 9 === 3 ? 3 : 11) === 0 ? 'absent' : 'present';
        if ((i + n * 3) % 47 === 0) { marks[s.prn] = 'leave'; notes[s.prn] = ['Medical leave', 'OD: college duty', 'Hackathon'][n % 3]; }
      });
      sessions.push({ id: sessionId(date, subjectId, start), date, start, end, room, subjectId, marks, notes, finalized: true, method: 'Face', takenAt: `${date}T${start}` });
    });
  }
  // one demo extra lecture, outside the timetable
  const usual = sessions.findLast(s => s.subjectId === 'daa'), extraDay = addDays(today, -4);
  sessions.push({ ...usual, id: sessionId(extraDay, 'daa', '15:10'), date: extraDay, takenAt: `${extraDay}T15:10`, start: '15:10', end: '16:00', room: 'E-522', marks: { ...usual.marks }, notes: { ...usual.notes } });
  sessions.at(-2).takenAt = new Date(Date.now() - 2 * 3600e3).toISOString(); // demo: one still editable
  const absences = prn => sessions.filter(s => s.marks[prn] === 'absent').reverse();
  const request = (n, i, type, text) => ({ id: `REQ-${n}`, prn: students[i].prn, type, sessionId: absences(students[i].prn)[0]?.id, text, status: 'submitted', remark: '', date: addDays(today, -n % 3) });
  return {
    students, sessions,
    requests: [request(101, 3, 'correction', 'I was present but my face was not detected.'), request(102, 12, 'leave', 'I was representing the college in a competition.'), request(103, 22, 'correction', 'I sat in the last row.')],
    notices: [], audit: [], notes: {}, read: false,
    policy: { threshold: 75, warningMargin: 5, leavePolicy: 'present' }
  };
}

export let db;
export function save() {
  if (!demo) return; // real records are never stored in the browser
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* storage unavailable: kept for this tab only */ }
}

/** Demo: browser data. Live: everything is read from Supabase (fd_load() in supabase-faculty.sql). */
export async function init() {
  if (demo) {
    try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { db = seed(); }
    return;
  }
  const { data, error } = await sb.rpc('fd_load');
  if (error?.message.includes('Sign in as faculty')) return location.replace(window.VISIONAUTH_CONFIG.studentDashboardUrl);
  check({ data, error }, 'Loading');
  if (!data.classes.length) throw new Error('No subject is assigned to this faculty account (divisions.teaching).');
  const key = (c, s = c.subject_code) => [s, c.division, c.batch || '', c.year_of_study, c.dept_code].join('~');
  SUBJECTS = data.classes.map(c => ({ id: key(c), code: c.subject_code, name: c.subject_name, type: c.course_type,
    short: c.subject_name.split(/\s+/).filter(w => !/^(and|of|the|lab|laboratory)$/i.test(w)).map(w => w[0]).join('').toUpperCase() + (c.course_type === 'Lab' ? ' Lab' : ''),
    division: c.division, batch: c.batch, year: c.year_of_study, dept: c.dept_code }));
  const periods = PERIODS.filter(p => p[2] === undefined); // slot 1 is the first teaching period
  TIMETABLE = {};
  data.timetable.forEach(t => (TIMETABLE[t.weekday] ||= []).push([key(t), ...periods[t.slot - 1].slice(0, 2), t.room || '']));
  const sessions = data.sessions.map(s => {
    const [start, end] = periods[s.slot - 1] || periods[0], subjectId = key(s);
    const marks = s.marks.filter(m => m.status !== 'unconfirmed');
    return { id: sessionId(s.session_date, subjectId, start), dbId: s.session_id, subjectId, date: s.session_date, start, end, extra: s.is_extra,
      takenAt: s.created_at, finalized: s.state === 'finalized', method: s.source, marks: Object.fromEntries(marks.map(m => [m.prn, m.status])),
      notes: Object.fromEntries(marks.map(m => [m.prn, m.note?.replace(/^Marked P: /, '')])) };
  });
  ME = { ...data.me, department: data.me.department || DEPARTMENT, designation: data.me.designation || 'Faculty' };
  db = { students: data.students.map((s, i) => ({ ...s, roll: i + 1 })), sessions,
    requests: data.requests.map(r => ({ id: r.id, prn: r.prn, type: r.type, sessionId: sessions.find(s => s.dbId === r.session_id)?.id, text: r.message, status: r.status, remark: r.remark || '' })),
    notices: data.notices.map(n => ({ id: n.id, title: n.title, body: n.body, subjectId: n.class_id, at: Date.parse(n.created_at) })),
    audit: [], notes: {}, policy: { threshold: 75, warningMargin: 5, leavePolicy: 'present' } };
}
export function reset() { db = seed(); save(); }
export function log(text) { db.audit.unshift({ at: Date.now(), text }); db.audit.length = Math.min(db.audit.length, 100); }

export const subject = id => SUBJECTS.find(s => s.id === id);
export const student = prn => db.students.find(s => s.prn === prn);
export const sorted = () => [...db.sessions].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));

/* College rule, per subject: 75% without leave. If short, approved leave is counted. If still short: detained. */
export function eligibility(marks) {
  const total = marks.length, present = marks.filter(m => m === 'present').length, leave = marks.filter(m => m === 'leave').length;
  const percent = total ? 100 * present / total : null, withLeave = total ? 100 * (present + leave) / total : null;
  const min = db.policy.threshold;
  const status = !total ? 'none' : percent >= min ? 'ok' : withLeave >= min ? 'leave' : 'detained';
  return { attended: present, conducted: total, percent, withLeave, status };
}
export const STATUS = { none: 'No lectures', ok: 'Eligible', leave: 'Eligible with leave', detained: 'Detained' };
export const stats = (prn, subjectId) => eligibility(db.sessions.filter(s => s.finalized && s.marks[prn] && (!subjectId || s.subjectId === subjectId)).map(s => s.marks[prn]));
export const pending = () => ({ requests: db.requests.filter(r => r.status === 'submitted') });

export async function saveSession(session, reason) {
  if (!demo) {
    const old = db.sessions.find(s => s.id === session.id);
    const changes = Object.entries(session.marks).filter(([prn, v]) => old.marks[prn] !== v).map(([prn, status]) =>
      ({ prn, status, reason: status === 'leave' ? `Marked P: ${session.notes[prn]}` : `Correction: ${reason}` }));
    check(await sb.rpc('fd_correct', { p_session: old.dbId, p_changes: changes }), 'Saving correction');
  }
  const i = db.sessions.findIndex(s => s.id === session.id);
  session.takenAt = db.sessions[i]?.takenAt || new Date().toISOString();
  if (i < 0) db.sessions.push(session); else db.sessions[i] = session;
  log(`Attendance saved: ${subject(session.subjectId).name}, ${session.date} ${session.start}${reason ? ` (${reason})` : ''}`);
  save();
}
export async function decide(id, approve, remark) {
  const r = db.requests.find(x => String(x.id) === String(id));
  if (!r || r.status !== 'submitted') return;
  if (!demo) check(await sb.rpc('fd_decide', { p_id: r.id, p_approve: approve, p_remark: remark }), 'Saving decision');
  r.status = approve ? 'approved' : 'rejected'; r.remark = remark;
  const s = db.sessions.find(x => x.id === r.sessionId);
  if (approve && s) {
    s.marks[r.prn] = r.type === 'leave' ? 'leave' : 'present';
    if (r.type === 'leave') (s.notes ||= {})[r.prn] = r.text;
  }
  log(`Request ${r.id} ${r.status} for ${student(r.prn).name}`);
  save();
}
export async function postNotice(subjectId, title, body) {
  let row = { id: Date.now(), created_at: new Date().toISOString() };
  if (!demo) row.id = check(await sb.rpc('fd_post', { p_class: subjectId, p_title: title, p_body: body }), 'Posting');
  db.notices.unshift({ id: row.id, subjectId, title, body, at: Date.parse(row.created_at) });
  log(`Announcement posted: ${title}`); save();
}
export async function removeNotice(id) {
  if (!demo) check(await sb.rpc('fd_unpost', { p_id: id }), 'Deleting');
  db.notices = db.notices.filter(n => String(n.id) !== String(id)); save();
}
