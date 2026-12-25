import { html, $ } from './utils.js';
import { set, empty, pageHead, badge, bandBadge, dialog, toast, statusBadge } from './ui.js';
import { formatPercent, recovery } from './calc.js';
import { fmtDate } from './calendar.js';
import { db, SUBJECTS, subject, student, stats, sorted, save, demo } from './data.js';
import { DATASET } from './manage.js';

const bar = (percent, label) => html`<div class="progress" role="img" aria-label="${label}: ${formatPercent(percent)}"><span class="fill-${percent !== null && percent < db.policy.threshold ? 'low' : 'good'}" style="width:${percent ?? 0}%"></span></div>`;

export function openStudent(prn) {
  const s = student(prn); if (!s) return;
  const total = stats(prn), rec = recovery(total.attended, total.conducted, db.policy.threshold);
  const recent = sorted().reverse().filter(x => x.finalized && x.marks[prn]).slice(0, 8);
  const d = dialog({
    title: s.name, side: true,
    body: html`<p class="muted">${s.prn} · Roll ${s.roll}<br><a href="mailto:${s.email}">${s.email}</a></p>
      <div class="box"><h3>Overall ${formatPercent(total.percent)} ${bandBadge(total.band)}</h3>
        <p>${rec.state === 'below' ? `Must attend the next ${rec.required} sessions to reach ${db.policy.threshold}%.` : rec.state === 'meets' ? `Can miss ${rec.canMiss} more sessions.` : 'No attendance recorded yet.'}</p></div>
      ${SUBJECTS.map(x => { const r = stats(prn, x.id); return html`<p>${x.name}: <strong>${formatPercent(r.percent)}</strong> (${r.attended}/${r.conducted})</p>${bar(r.percent, x.name)}`; })}
      <h3>Recent sessions</h3><ul class="list">${recent.map(x => html`<li><span>${fmtDate(x.date)} · ${subject(x.subjectId).name}</span>${statusBadge(x.marks[prn])}</li>`)}</ul>
      ${demo ? html`<div class="field"><label for="note">Private mentoring note</label><textarea id="note" rows="3" maxlength="500">${db.notes[prn] || ''}</textarea></div>` : ''}`,
    footer: demo ? html`<button class="btn btn-primary" data-note>Save note</button>` : ''
  });
  $('[data-note]', d.el)?.addEventListener('click', () => { db.notes[prn] = $('#note', d.el).value.trim(); save(); d.close(); toast('Note saved.'); });
}

export function studentsPage({ el, params }) {
  let q = '', filter = params.get('filter') || '', sort = 'roll';
  set(el, html`${pageHead('Students', window.VISIONAUTH_CONFIG.className)}
    <div class="toolbar"><label class="search"><span class="sr-only">Search</span><input id="q" type="search" placeholder="Search name or PRN"></label>
      <select id="filter" aria-label="Filter"><option value="">All students</option><option value="low" ${filter === 'low' ? 'selected' : ''}>Below requirement</option><option value="warn">Close to minimum</option><option value="good">On track</option></select>
      <select id="sort" aria-label="Sort"><option value="roll">Sort by roll</option><option value="name">Sort by name</option><option value="low">Lowest attendance</option></select></div>
    <section class="card" id="list"></section>`);
  function draw() {
    const rows = db.students.map(s => ({ s, ...stats(s.prn) }))
      .filter(r => (!filter || r.band === filter) && `${r.s.name} ${r.s.prn}`.toLowerCase().includes(q))
      .sort((a, b) => sort === 'name' ? a.s.name.localeCompare(b.s.name) : sort === 'low' ? a.percent - b.percent : a.s.roll - b.s.roll);
    set($('#list', el), rows.length ? html`<div class="table-wrap"><table class="table"><thead><tr><th>Roll</th><th>Student</th><th>PRN</th><th>Attendance</th><th>Standing</th><th>Face dataset</th><th></th></tr></thead><tbody>
      ${rows.map(r => html`<tr><td>${r.s.roll}</td><td><strong>${r.s.name}</strong></td><td>${r.s.prn}</td><td style="min-width:140px">${formatPercent(r.percent)}${bar(r.percent, r.s.name)}</td>
        <td>${bandBadge(r.band)}</td><td>${badge(...DATASET[r.s.dataset.status])}</td><td><button class="btn btn-small" data-prn="${r.s.prn}">View</button></td></tr>`)}
      </tbody></table></div>` : empty('search-x', 'No students found', 'Change the search or filter.'));
  }
  el.addEventListener('input', e => {
    const { id, value } = e.target;
    if (id === 'q') q = value.trim().toLowerCase(); else if (id === 'filter') filter = value; else if (id === 'sort') sort = value;
    draw();
  });
  el.addEventListener('click', e => { const b = e.target.closest('[data-prn]'); if (b) openStudent(b.dataset.prn); });
  draw();
  if (params.get('prn')) openStudent(params.get('prn'));
}
