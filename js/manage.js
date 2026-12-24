/* Timetable, student requests, face dataset review and announcements. */
import { html, $ } from './utils.js';
import { set, icon, empty, pageHead, badge, toast, confirmDialog } from './ui.js';
import { fmtDate, fmtTime, fmtStamp, todayISO } from './calendar.js';
import { db, TIMETABLE, subject, student, decide, reviewDataset, weekday, log, save } from './data.js';

export const DATASET = { approved: ['good', 'Approved'], under_review: ['warn', 'Under review'], needs_action: ['low', 'Needs action'], not_submitted: ['none', 'Not submitted'] };
const changed = () => window.dispatchEvent(new Event('va:changed'));

export function timetablePage({ el }) {
  const today = weekday(todayISO());
  set(el, html`${pageHead('My timetable', 'Weekly teaching schedule')}
    <div class="tt">${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((day, i) => html`<section class="card ${today === i + 1 ? 'today' : ''}"><h2>${day}</h2>
      ${(TIMETABLE[i + 1] || []).map(([id, start, end, room]) => html`<a class="slot" href="#/take?subject=${id}${today === i + 1 ? `&start=${start}` : ''}"><strong>${subject(id).name}</strong><br><span class="small muted">${fmtTime(start)} – ${fmtTime(end)} · ${room}</span></a>`)}</section>`)}</div>`);
}

export function requestsPage({ el }) {
  function draw() {
    const list = [...db.requests].sort((a, b) => (a.status === 'submitted' ? 0 : 1) - (b.status === 'submitted' ? 0 : 1));
    set(el, html`${pageHead('Student requests', 'Attendance corrections and leave')}
      ${list.length ? list.map(r => { const s = db.sessions.find(x => x.id === r.sessionId); return html`<section class="card">
        <header class="card-head"><h2>${student(r.prn).name} · ${r.type === 'leave' ? 'Leave' : 'Attendance correction'}</h2>${badge(r.status === 'approved' ? 'good' : r.status === 'rejected' ? 'low' : 'warn', r.status === 'submitted' ? 'Pending' : r.status)}</header>
        <p class="muted small">${r.id} · ${s ? `${subject(s.subjectId).name}, ${fmtDate(s.date)} ${fmtTime(s.start)}` : 'Session not found'}</p><p>${r.text}</p>
        ${r.status === 'submitted' ? html`<div class="field"><label for="rm-${r.id}">Remark (required to reject)</label><input id="rm-${r.id}" maxlength="200"></div>
          <div class="actions"><button class="btn btn-primary" data-id="${r.id}" data-ok="1">${icon('check')}Approve</button><button class="btn" data-id="${r.id}" data-ok="">${icon('x')}Reject</button></div>`
          : r.remark ? html`<p class="small muted">Remark: ${r.remark}</p>` : ''}</section>`; }) : empty('inbox', 'No requests', 'Student requests appear here.')}`);
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    const remark = $(`#rm-${CSS.escape(b.dataset.id)}`, el).value.trim(), ok = !!b.dataset.ok;
    if (!ok && !remark) return toast('Add a remark before rejecting.', 'error');
    decide(b.dataset.id, ok, remark); toast(ok ? 'Request approved and attendance updated.' : 'Request rejected.'); changed(); draw();
  });
  draw();
}

export function datasetsPage({ el }) {
  function draw() {
    const list = db.students.filter(s => s.dataset.status !== 'approved');
    set(el, html`${pageHead('Face datasets', `${db.students.length - list.length} of ${db.students.length} approved`)}
      <p class="notice">${icon('shield')}Photographs stay in the registration module. Review them there before recording a decision here.</p>
      ${list.length ? list.map(s => html`<section class="card"><header class="card-head"><h2>${s.name} <span class="muted small">${s.prn}</span></h2>${badge(...DATASET[s.dataset.status])}</header>
        ${s.dataset.reason ? html`<p class="muted">${s.dataset.reason}</p>` : ''}
        ${s.dataset.status === 'under_review' ? html`<div class="field"><label for="why-${s.prn}">Feedback (required to return)</label><input id="why-${s.prn}" maxlength="200"></div>
          <div class="actions"><button class="btn btn-primary" data-prn="${s.prn}" data-ok="1">Approve</button><button class="btn" data-prn="${s.prn}" data-ok="">Ask for retake</button></div>` : html`<p class="small muted">Waiting for the student.</p>`}</section>`)
        : empty('shield-check', 'All approved', 'No dataset needs attention.')}`);
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-prn]'); if (!b) return;
    const why = $(`#why-${CSS.escape(b.dataset.prn)}`, el).value.trim(), ok = !!b.dataset.ok;
    if (!ok && !why) return toast('Tell the student what to retake.', 'error');
    reviewDataset(b.dataset.prn, ok, why); toast('Review saved.'); changed(); draw();
  });
  draw();
}

export function noticesPage({ el }) {
  function draw() {
    set(el, html`${pageHead('Announcements', 'Messages for your class')}
      <section class="card"><form id="nf"><div class="field"><label for="title">Title</label><input id="title" required maxlength="80"></div>
        <div class="field"><label for="body">Message</label><textarea id="body" rows="3" required maxlength="600"></textarea></div>
        <div class="actions"><button class="btn btn-primary" type="submit">${icon('send')}Post</button></div></form>
        <p class="small muted">Demo: saved in this browser. Delivery to students needs the backend.</p></section>
      ${db.notices.length ? db.notices.map((n, i) => html`<section class="card"><header class="card-head"><h2>${n.title}</h2><button class="btn btn-small" data-del="${i}">Delete</button></header><p>${n.body}</p><p class="small muted">${fmtStamp(n.at)}</p></section>`) : empty('megaphone', 'No announcements', 'Posted messages appear here.')}`);
  }
  el.addEventListener('submit', e => {
    e.preventDefault();
    const title = $('#title', el).value.trim(), body = $('#body', el).value.trim();
    if (!title || !body) return toast('Enter a title and message.', 'error');
    db.notices.unshift({ title, body, at: Date.now() }); log(`Announcement posted: ${title}`); save(); toast('Announcement posted.'); draw();
  });
  el.addEventListener('click', async e => {
    const i = e.target.closest('[data-del]')?.dataset.del;
    if (i === undefined || !await confirmDialog('Delete announcement?', 'This cannot be undone.', 'Delete')) return;
    db.notices.splice(+i, 1); save(); draw();
  });
  draw();
}
