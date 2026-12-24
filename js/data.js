/* Single data layer. Demo data is FICTIONAL and kept in localStorage.
   To connect a backend, replace load/save and the actions below with API calls. */
import { summarize, band } from './calc.js';
import { addDays, todayISO, fromISO } from './calendar.js';

const KEY = 'va.faculty.v1';
export const ME = { name: 'Dr. Meera Joshi', first: 'Meera', email: 'meera.joshi@example.edu', department: 'CSE (AIML)', designation: 'Assistant Professor' };
export const SUBJECTS = [
  { id: 'ds', code: 'DEMO-AI201', name: 'Data Structures', type: 'Theory' },
  { id: 'dsl', code: 'DEMO-AI211', name: 'Data Structures Laboratory', type: 'Practical' }
];
export const TIMETABLE = { // weekday -> [subject, start, end, room]
  1: [['ds', '09:00', '10:00', 'A-204'], ['ds', '11:15', '12:15', 'A-204']],
  2: [['dsl', '13:00', '15:00', 'Lab B-1']],
  3: [['ds', '10:00', '11:00', 'A-206'], ['dsl', '13:00', '15:00', 'Lab B-1']],
  4: [['ds', '09:00', '10:00', 'A-204']],
  5: [['ds', '10:00', '11:00', 'A-204'], ['dsl', '13:00', '15:00', 'Lab B-3']]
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
  for (let back = 42; back >= 1; back--) {
    const date = addDays(today, -back);
    (TIMETABLE[weekday(date)] || []).forEach(([subjectId, start, end, room]) => {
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
export let saveFailed = false;
try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch { db = seed(); }
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); saveFailed = false; } catch { saveFailed = true; }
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

export function saveSession(session, reason) {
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
export function reviewDataset(prn, approve, reason) {
  const s = student(prn);
  s.dataset = { status: approve ? 'approved' : 'needs_action', reason: approve ? '' : reason };
  log(`Face dataset ${approve ? 'approved' : 'returned'}: ${s.name}`);
  save();
}
