/* Student requests and announcements. */
import { html, $ } from './utils.js';
import { set, icon, empty, pageHead, badge, toast, confirmDialog } from './ui.js';
import { fmtDate, fmtTime, fmtStamp } from './calendar.js';
import { db, SUBJECTS, subject, student, decide, demo, classLabel, postNotice, removeNotice } from './data.js';

const changed = () => window.dispatchEvent(new Event('va:changed'));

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
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    const remark = $(`#rm-${CSS.escape(b.dataset.id)}`, el).value.trim(), ok = !!b.dataset.ok;
    if (!ok && !remark) return toast('Add a remark before rejecting.', 'error');
    try { await decide(b.dataset.id, ok, remark); } catch (err) { return toast(err.message, 'error'); } toast(ok ? 'Request approved and attendance updated.' : 'Request rejected.'); changed(); draw();
  });
  draw();
}

export function noticesPage({ el }) {
  function draw() {
    set(el, html`${pageHead('Announcements', 'Send a notice to one of your classes')}
      <section class="card"><form id="nf"><div class="field"><label for="to">To</label><select id="to">${SUBJECTS.map(s => html`<option value="${s.id}">${s.name} (${classLabel(s)})</option>`)}</select></div>
        <div class="field"><label for="title">Title</label><input id="title" required maxlength="80"></div>
        <div class="field"><label for="body">Message</label><textarea id="body" rows="3" required maxlength="600"></textarea></div>
        <div class="actions"><button class="btn btn-primary" type="submit">${icon('send')}Post announcement</button></div></form></section>
      <h2>Previous announcements</h2>
      ${db.notices.length ? db.notices.map(n => { const s = subject(n.subjectId); return html`<section class="card"><header class="card-head"><h2>${n.title}</h2><button class="btn btn-small" data-del="${n.id}">Delete</button></header><p>${n.body}</p><p class="small muted">${s ? `${s.name}, ${classLabel(s)}. ` : ''}${fmtStamp(n.at)}</p></section>`; }) : empty('megaphone', 'No announcements yet', 'Posted messages appear here.')}`);
  }
  el.addEventListener('submit', async e => {
    e.preventDefault();
    const title = $('#title', el).value.trim(), body = $('#body', el).value.trim();
    if (!title || !body) return toast('Enter a title and message.', 'error');
    try { await postNotice($('#to', el).value, title, body); } catch (err) { return toast(err.message, 'error'); }
    toast('Announcement posted.'); draw();
  });
  el.addEventListener('click', async e => {
    const id = e.target.closest('[data-del]')?.dataset.del;
    if (id === undefined || !await confirmDialog('Delete announcement?', 'This cannot be undone.', 'Delete')) return;
    try { await removeNotice(id); } catch (err) { return toast(err.message, 'error'); }
    draw();
  });
  draw();
}
