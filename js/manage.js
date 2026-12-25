/* Timetable, student requests, face dataset review and announcements. */
import { html, $ } from './utils.js';
import { set, icon, empty, pageHead, badge, toast, confirmDialog } from './ui.js';
import { fmtDate, fmtTime, fmtStamp, fmtDayMonth, fmtWeekday, todayISO, weekStart, addDays } from './calendar.js';
import { PERIODS } from './periods.js';
import { sb } from './api.js';
import { db, TIMETABLE, subject, student, decide, reviewDataset, log, save, demo, holiday } from './data.js';

export const DATASET = { approved: ['good', 'Approved'], under_review: ['warn', 'Under review'], needs_action: ['low', 'Needs action'], not_submitted: ['none', 'Not submitted'] };
const changed = () => window.dispatchEvent(new Event('va:changed'));

export function timetablePage({ el }) {
  const start = weekStart(todayISO());
  const days = Array.from({ length: 5 }, (_, i) => addDays(start, i));
  const isBreak = p => p[2] !== undefined;
  const row = (d, index) => {
    const out = [], list = holiday(d) ? [] : TIMETABLE[index + 1] || [];
    for (let i = 0; i < PERIODS.length;) {
      const p = PERIODS[i];
      if (isBreak(p)) { if (index === 0) out.push(html`<td class="tt-break" rowspan="5"><span>${p[2]}</span></td>`); i++; continue; }
      const here = list.filter(s => s[1] >= p[0] && s[1] < p[1]);
      let span = 1;
      while (PERIODS[i + span] && !isBreak(PERIODS[i + span]) && here.some(s => s[2] > PERIODS[i + span][0])) span++;
      out.push(html`<td colspan="${span}">${here.map(([id, from, , room]) => html`<a class="lesson" href="#/take?subject=${id}${d === todayISO() ? `&start=${from}` : ''}" title="${subject(id).name}"><strong>${subject(id).short}</strong><span>${room}</span></a>`)}</td>`);
      i += span;
    }
    return out;
  };
  set(el, html`${pageHead('My Timetable', `Week of ${fmtDayMonth(start)} – ${fmtDayMonth(days[4])}`)}
    <div class="tt-wrap" tabindex="0" role="region" aria-label="Weekly timetable"><table class="tt">
      <colgroup><col class="c-day">${PERIODS.map(p => html`<col class="${p[2] === '' ? 'c-gap' : isBreak(p) ? 'c-break' : ''}">`)}</colgroup>
      <thead><tr><th scope="col">Day / Time</th>${PERIODS.map(p => html`<th scope="col" class="${isBreak(p) ? 'narrow' : ''}">${p[2] === '' ? '' : `${p[0]} to ${p[1]}`}</th>`)}</tr></thead>
      <tbody>${days.map((d, i) => html`<tr class="${d === todayISO() ? 'is-today' : ''}"><th scope="row" class="tt-day"><strong>${fmtWeekday(d)}</strong><span>${holiday(d) || fmtDayMonth(d)}</span></th>${row(d, i)}</tr>`)}</tbody></table></div>`);
}

const offline = (el, title) => set(el, html`${pageHead(title, '')}${empty('database', 'No data yet', 'The backend for this section is not connected.')}`);

export function requestsPage({ el }) {
  if (!demo) return offline(el, 'Student requests');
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

async function showPhotos(box, prn) {
  box.textContent = 'Loading…';
  const files = await Promise.all(Array.from({ length: 8 }, (_, i) => sb.storage.from(window.VISIONAUTH_CONFIG.photoBucket).download(`${prn}/angle_${i + 1}.jpg`)));
  box.textContent = '';
  files.forEach(({ data }, i) => {
    if (!data) return;
    const img = Object.assign(new Image(), { alt: `Angle ${i + 1}`, src: URL.createObjectURL(data) });
    img.onload = () => URL.revokeObjectURL(img.src);
    box.append(img);
  });
  if (!box.children.length) box.textContent = 'No photographs could be read.';
}

export function datasetsPage({ el }) {
  function draw() {
    const list = db.students.filter(s => s.dataset.status !== 'approved');
    set(el, html`${pageHead('Face datasets', `${db.students.length - list.length} of ${db.students.length} approved`)}
      <p class="notice">${icon('shield')}${demo ? 'Demo: no photographs are shown.' : 'Photographs are biometric data. Do not copy or share them.'}</p>
      ${list.length ? list.map(s => html`<section class="card"><header class="card-head"><h2>${s.name} <span class="muted small">${s.prn}</span></h2>${badge(...DATASET[s.dataset.status])}</header>
        ${s.dataset.reason ? html`<p class="muted">${s.dataset.reason}</p>` : ''}
        ${demo ? '' : html`<div><button class="btn btn-small" data-photos="${s.prn}">View photographs</button><div class="thumbs" id="ph-${s.prn}"></div></div>`}
        ${s.dataset.status === 'under_review' ? html`<div class="field"><label for="why-${s.prn}">Feedback (required to return)</label><input id="why-${s.prn}" maxlength="200"></div>
          <div class="actions"><button class="btn btn-primary" data-prn="${s.prn}" data-ok="1">Approve</button><button class="btn" data-prn="${s.prn}" data-ok="">Ask for retake</button></div>` : html`<p class="small muted">Waiting for the student.</p>`}</section>`)
        : empty('shield-check', 'All approved', 'No dataset needs attention.')}`);
  }
  el.addEventListener('click', async e => {
    const view = e.target.closest('[data-photos]');
    if (view) return showPhotos($(`#ph-${CSS.escape(view.dataset.photos)}`, el), view.dataset.photos);
    const b = e.target.closest('[data-prn]'); if (!b) return;
    const why = $(`#why-${CSS.escape(b.dataset.prn)}`, el).value.trim(), ok = !!b.dataset.ok;
    if (!ok && !why) return toast('Tell the student what to retake.', 'error');
    try { await reviewDataset(b.dataset.prn, ok, why); } catch (err) { return toast(err.message, 'error'); }
    toast('Review saved.'); changed(); draw();
  });
  draw();
}

export function noticesPage({ el }) {
  if (!demo) return offline(el, 'Announcements');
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
