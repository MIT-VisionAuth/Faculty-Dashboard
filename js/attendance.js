/* Take attendance (also edits a saved session) and the session records list. */
import { html, $ } from './utils.js';
import { set, icon, toast, pageHead, badge, empty, confirmDialog } from './ui.js';
import { setGuard } from './router.js';
import { formatPercent } from './calc.js';
import { todayISO, fmtDate, fmtTime } from './calendar.js';
import { db, SUBJECTS, TIMETABLE, subject, sessionId, weekday, saveSession, classPercent, count, sorted, demo, holiday } from './data.js';

export function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell.trim()); cell = ''; }
    else if (c === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  row.push(cell.trim()); rows.push(row);
  const head = rows.shift().map(h => h.toLowerCase());
  return rows.filter(r => r.some(Boolean)).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] || ''])));
}

export function takePage({ el, params }) {
  const editing = db.sessions.find(s => s.id === params.get('id'));
  let form = editing ? { date: editing.date, subjectId: editing.subjectId, start: editing.start }
    : { date: todayISO(), subjectId: params.get('subject') || SUBJECTS[0].id, start: params.get('start') || '' };
  let marks, photo = '', unknown = [], method = 'Manual', dirty = false;
  const slot = () => (TIMETABLE[weekday(form.date)] || []).find(x => x[0] === form.subjectId && x[1] === form.start);
  const existing = () => db.sessions.find(s => s.id === sessionId(form.date, form.subjectId, form.start));

  function pick() { // default start time, then load any saved marks
    if (!form.start) form.start = (TIMETABLE[weekday(form.date)] || []).find(x => x[0] === form.subjectId)?.[1] || '09:00';
    const s = existing();
    marks = s ? { ...s.marks } : Object.fromEntries(db.students.map(x => [x.prn, 'absent']));
    method = s?.method || 'Manual'; unknown = []; dirty = false;
  }
  setGuard(() => confirmDialog('Leave without saving?', 'Your attendance changes will be lost.', 'Leave'), () => dirty);

  function draw() {
    const s = existing();
    const n = v => Object.values(marks).filter(m => m === v).length;
    set(el, html`
      ${pageHead('Take attendance', s ? `Editing a ${s.finalized ? 'finalised' : 'draft'} session` : 'New session')}
      <section class="card"><div class="form-grid">
        <div class="field"><label for="date">Date</label><input type="date" id="date" max="${todayISO()}" value="${form.date}"></div>
        <div class="field"><label for="subjectId">Subject</label><select id="subjectId">${SUBJECTS.map(x => html`<option value="${x.id}" ${x.id === form.subjectId ? 'selected' : ''}>${x.name}</option>`)}</select></div>
        <div class="field"><label for="start">Start time</label><input type="time" id="start" value="${form.start}"></div></div>
        <div class="actions"><label class="btn">${icon('image')}Class photo<input type="file" id="photo" accept="image/*" hidden></label>
          ${demo ? html`<button class="btn btn-primary" data-act="scan">${icon('scan-face')}Run recognition (demo)</button>` : ''}
          <label class="btn">${icon('upload')}Import CSV<input type="file" id="csv" accept=".csv" hidden></label></div>
        <p class="muted small">${demo ? 'Demo recognition is simulated and does not read the photo. ' : ''}Recognition results can be imported as a CSV with a prn column.</p>
        ${holiday(form.date) ? html`<p class="notice">${icon('party-popper')}Holiday: ${holiday(form.date)}. Record only an extra class.</p>` : ''}
        ${photo ? html`<img class="photo" src="${photo}" alt="Class photograph">` : ''}
      </section>
      ${unknown.length ? html`<section class="card"><header class="card-head"><h2>Unrecognised faces</h2></header><ul class="list">${unknown.map((u, i) => html`<li><span>${u}. Mark the student by hand if needed.</span><button class="btn btn-small" data-dismiss="${i}">Dismiss</button></li>`)}</ul></section>` : ''}
      <section class="card"><header class="card-head"><h2>${n('present')} present · ${n('absent')} absent · ${n('leave')} on leave</h2>
          <div class="right"><button class="btn btn-small" data-all="present">All present</button><button class="btn btn-small" data-all="absent">All absent</button></div></header>
        <div class="roll">${db.students.map(x => html`<div><span><strong>${x.roll}. ${x.name}</strong><small class="muted">${x.prn}</small></span>
          <button class="mark ${marks[x.prn]}" data-prn="${x.prn}" aria-label="${x.name}: ${marks[x.prn]}. Change">${{ present: 'Present', absent: 'Absent', leave: 'Leave' }[marks[x.prn]]}</button></div>`)}</div>
        ${s?.finalized ? html`<div class="field"><label for="reason">Reason for correction</label><input id="reason" maxlength="120"></div>` : ''}
        <div class="actions">${s?.finalized ? '' : html`<button class="btn" data-act="draft">Save draft</button>`}<button class="btn btn-primary" data-act="final">${s?.finalized ? 'Save correction' : 'Finalise attendance'}</button></div>
      </section>`);
  }

  async function commit(finalized) {
    const s = existing(), reason = $('#reason', el)?.value.trim();
    if (!form.date || !form.start) return toast('Choose a date and time.', 'error');
    if (form.date > todayISO()) return toast('Attendance cannot be recorded for a future date.', 'error');
    if (s?.finalized && !reason) return toast('Enter a reason for the correction.', 'error');
    if (s && !editing && s.finalized) return toast('This session is already recorded. Open it from Records.', 'error');
    if (finalized && !s?.finalized && !await confirmDialog('Finalise attendance?', 'Students will see this as final. Later changes need a reason.', 'Finalise')) return;
    try { await saveSession({ id: sessionId(form.date, form.subjectId, form.start), ...form, end: slot()?.[2] || '', room: slot()?.[3] || 'Extra class', marks: { ...marks }, finalized, method }, reason); } catch (e) { return toast(e.message, 'error'); }
    dirty = false; toast(finalized ? 'Attendance saved.' : 'Draft saved.');
    window.dispatchEvent(new Event('va:changed'));
    location.hash = '#/records';
  }

  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const { prn, all, act, dismiss } = b.dataset;
    if (prn) marks[prn] = { present: 'absent', absent: 'leave', leave: 'present' }[marks[prn]];
    else if (all) db.students.forEach(x => { marks[x.prn] = all; });
    else if (dismiss) unknown.splice(+dismiss, 1);
    else if (act === 'scan') {
      db.students.forEach((x, i) => { marks[x.prn] = x.dataset.status === 'approved' && (i + 3) % 8 ? 'present' : 'absent'; });
      unknown = ['Face 1: score 0.41 is below the 0.458 threshold', 'Face 2: margin 0.02 is below 0.05']; method = 'Face (demo)';
    } else if (act === 'draft' || act === 'final') return commit(act === 'final');
    else return;
    dirty = true; draw();
    if (prn) el.querySelector(`[data-prn="${CSS.escape(prn)}"]`).focus();
  });
  el.addEventListener('change', async e => {
    const { id, files, value } = e.target;
    if (id === 'photo' && files[0]) { if (photo) URL.revokeObjectURL(photo); photo = URL.createObjectURL(files[0]); }
    else if (id === 'csv' && files[0]) {
      const rows = parseCSV(await files[0].text());
      const found = new Set(rows.filter(r => r.prn && !/absent|unknown/i.test(r.status || '')).map(r => r.prn));
      if (!db.students.some(x => found.has(x.prn))) return toast('No PRN in the file matches this class.', 'error');
      db.students.forEach(x => { marks[x.prn] = found.has(x.prn) ? 'present' : 'absent'; });
      method = 'CSV import'; dirty = true;
    } else if (['date', 'subjectId', 'start'].includes(id)) {
      if (dirty && !await confirmDialog('Discard changes?', 'Changing the session clears the marks you have not saved.', 'Discard')) return draw();
      form = { ...form, [id]: value, ...(id === 'start' ? {} : { start: '' }) }; pick();
    } else return;
    draw();
  });
  pick(); draw();
}

export function recordsPage({ el }) {
  let filter = '';
  function draw() {
    const list = sorted().reverse().filter(s => !filter || s.subjectId === filter);
    set(el, html`${pageHead('Attendance records', `${list.length} sessions`)}
      <div class="toolbar"><select aria-label="Filter by subject" id="f"><option value="">All subjects</option>${SUBJECTS.map(x => html`<option value="${x.id}" ${x.id === filter ? 'selected' : ''}>${x.name}</option>`)}</select></div>
      <section class="card">${list.length ? html`<div class="table-wrap"><table class="table"><thead><tr><th>Date</th><th>Time</th><th>Subject</th><th>Present</th><th>Absent</th><th>Leave</th><th>Attendance</th><th>Method</th><th>Status</th><th></th></tr></thead><tbody>
        ${list.map(s => html`<tr><td>${fmtDate(s.date)}</td><td>${fmtTime(s.start)}</td><td>${subject(s.subjectId).name}</td><td>${count(s, 'present')}</td><td>${count(s, 'absent')}</td><td>${count(s, 'leave')}</td>
          <td>${formatPercent(classPercent([{ ...s, finalized: true }]))}</td><td>${s.method}</td><td>${s.finalized ? badge('good', 'Final') : badge('warn', 'Draft')}</td><td><a class="btn btn-small" href="#/take?id=${encodeURIComponent(s.id)}">Edit</a></td></tr>`)}
        </tbody></table></div>` : empty('clipboard-list', 'No sessions', 'Recorded sessions appear here.')}</section>`);
  }
  el.addEventListener('change', e => { filter = e.target.value; draw(); });
  draw();
}
