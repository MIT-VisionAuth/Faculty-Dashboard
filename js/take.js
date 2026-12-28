/* Correct a saved session. Attendance itself is taken by face recognition. */
import { html, $ } from './utils.js';
import { set, pageHead, toast, confirmDialog, icon } from './ui.js';
import { todayISO } from './calendar.js';
import { db, SUBJECTS, TIMETABLE, subject, roster, weekday, sessionId, saveSession, classLabel, editable } from './data.js';
import { setGuard } from './router.js';

const REASONS = ['Medical leave', 'OD: college duty', 'Hackathon', 'Club work'];
const WORD = { present: 'Present', absent: 'Absent', leave: 'P' };
const slots = date => [...(TIMETABLE[weekday(date)] || [])].sort((a, b) => a[1].localeCompare(b[1]));

export function takePage({ el, params }) {
  const editing = db.sessions.find(s => s.id === params.get('id'));
  const now = new Date().toTimeString().slice(0, 5);
  const latest = slots(todayISO()).filter(x => x[1] <= now).at(-1) || slots(todayISO())[0];
  const form = editing ? { date: editing.date, subjectId: editing.subjectId, start: editing.start }
    : { date: todayISO(), subjectId: params.get('subject') || latest?.[0] || SUBJECTS[0].id, start: params.get('start') || '' };
  if (!editing) { location.hash = '#/attendance'; return; }
  if (!editable(editing)) { toast('This session is locked: the 36-hour edit window has ended.', 'error'); location.hash = '#/attendance'; return; }
  let marks, notes, dirty = false;
  const slot = () => slots(form.date).find(x => x[0] === form.subjectId && x[1] === form.start);
  const saved = () => db.sessions.find(s => s.id === sessionId(form.date, form.subjectId, form.start));

  function load() {
    if (!form.start) form.start = slots(form.date).findLast(x => x[0] === form.subjectId)?.[1] || now;
    const s = saved();
    marks = Object.fromEntries(roster(form.subjectId).map(x => [x.prn, s?.marks[x.prn] || 'present']));
    notes = { ...s?.notes }; dirty = false;
  }
  setGuard(() => confirmDialog('Leave without saving?', 'Your changes will be lost.', 'Leave'), () => dirty);

  const count = v => Object.values(marks).filter(m => m === v).length;
  const summary = () => `${count('present')} present, ${count('absent')} absent, ${count('leave')} P`;

  function draw() {
    const list = roster(form.subjectId), s = saved();
    set(el, html`${pageHead('Correct attendance', 'Change only what face recognition got wrong. Tap a student to switch status.')}
      <p><strong>${subject(form.subjectId).name}</strong>, ${form.date} at ${form.start}</p>
      <div class="tiles">${list.map((x, i) => html`<button class="tile ${marks[x.prn]}" data-prn="${x.prn}" title="${x.name}, ${x.prn}"><strong>${i + 1}</strong><span>${x.name}</span><small>${WORD[marks[x.prn]]}</small></button>`)}</div>
      ${list.filter(x => marks[x.prn] === 'leave').map(x => html`<div class="field"><label>Reason for P: ${x.name}</label><select data-note="${x.prn}"><option value="">Choose a reason</option>${[...new Set([...REASONS, notes[x.prn]].filter(Boolean))].map(r => html`<option ${r === notes[x.prn] ? 'selected' : ''}>${r}</option>`)}</select></div>`)}
      ${s ? html`<div class="field"><label for="why">Reason for correction</label><input id="why" maxlength="120"></div>` : ''}
      <div class="savebar"><strong aria-live="polite">${summary()}</strong><button class="btn btn-primary" id="save">${icon('check')}Save attendance</button></div>`);
  }

  async function commit() {
    const s = saved(), reason = $('#why', el)?.value.trim();
    if (!form.date || !form.start || form.date > todayISO()) return toast('Choose a date and time that is not in the future.', 'error');
    if (s && !reason) return toast('Enter a reason for the correction.', 'error');
    if (Object.keys(marks).some(p => marks[p] === 'leave' && !notes[p])) return toast('Choose a reason for every P.', 'error');
    if (!await confirmDialog('Save attendance?', `${subject(form.subjectId).name}: ${summary()}.`, 'Save')) return;
    try {
      await saveSession({ id: sessionId(form.date, form.subjectId, form.start), ...form, end: slot()?.[2] || '', room: slot()?.[3] || s?.room || 'Extra class',
        marks: { ...marks }, notes: Object.fromEntries(Object.entries(notes).filter(([p]) => marks[p] === 'leave')), finalized: true, method: s?.method || 'Manual' }, reason);
    } catch (e) { return toast(e.message, 'error'); }
    dirty = false; toast('Attendance saved.');
    location.hash = '#/attendance';
  }

  el.addEventListener('click', e => {
    if (e.target.closest('#save')) return commit();
    const prn = e.target.closest('[data-prn]')?.dataset.prn; if (!prn) return;
    marks[prn] = { present: 'absent', absent: 'leave', leave: 'present' }[marks[prn]];
    dirty = true; draw();
    $(`[data-prn="${CSS.escape(prn)}"]`, el).focus();
  });
  el.addEventListener('change', e => {
    const { value, dataset } = e.target;
    if (dataset.note) { notes[dataset.note] = value; dirty = true; }
  });
  load(); draw();
}
