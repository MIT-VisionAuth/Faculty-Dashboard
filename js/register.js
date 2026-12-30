/* Attendance register (PRN x lecture) and the student list with history. */
import { html, $ } from './utils.js';
import { set, empty, pageHead } from './ui.js';
import { formatPercent } from './calc.js';
import { fmtDate, fmtDayMonth, fmtTime, fmtMonth, monthKey, todayISO } from './calendar.js';
import { db, SUBJECTS, subject, roster, stats, sorted, classLabel, isExtra, editable, eligibility, STATUS } from './data.js';
import { openStudent } from './students.js';

let chosen; // shared by both tabs
const current = () => (chosen = subject(chosen) ? chosen : SUBJECTS[0].id);
const picker = () => html`<select id="subject" aria-label="Subject">${SUBJECTS.map(s => html`<option value="${s.id}" ${s.id === current() ? 'selected' : ''}>${s.name} (${classLabel(s)})</option>`)}</select>`;
const held = () => sorted().filter(s => s.finalized && s.subjectId === current());
const monthPercent = prn => formatPercent(eligibility(held().filter(s => monthKey(s.date) === monthKey(todayISO())).map(s => s.marks[prn]).filter(Boolean)).percent);
const overall = r => html`${formatPercent(r.percent)}${r.status === 'leave' ? html`<small>${formatPercent(r.withLeave)} with leave</small>` : r.status === 'detained' ? html`<small>Detained</small>` : ''}`;
const CELL = { present: ['1', 'Present'], absent: ['0', 'Absent'], leave: ['P', 'Approved leave'] };

export function registerPage({ el }) {
  let month; // undefined: latest month, '': full semester
  function draw() {
    const all = held(), months = [...new Set(all.map(s => monthKey(s.date)))];
    if (month === undefined || (month && !months.includes(month))) month = months.at(-1) || '';
    const list = all.filter(s => !month || monthKey(s.date) === month);
    set(el, html`${pageHead('Attendance', '1 present, 0 absent, P approved leave (hover to see why). Underlined dates can still be corrected (36 hours). Gold marks an extra lecture.')}
      <div class="toolbar">${picker()}<select id="month" aria-label="Period">${months.map(m => html`<option value="${m}" ${m === month ? 'selected' : ''}>${fmtMonth(m)}</option>`)}<option value="" ${month ? '' : 'selected'}>Full semester</option></select><button class="btn" id="csv">Download CSV</button></div>
      ${list.length ? html`<div class="register" tabindex="0" role="region" aria-label="Attendance register"><table><thead><tr><th scope="col">PRN</th><th scope="col" class="name">Name</th>${list.map(s => html`<th scope="col" class="${isExtra(s) ? 'extra' : ''}" title="${isExtra(s) ? 'Extra lecture' : ''}">${editable(s) ? html`<a href="#/take?id=${encodeURIComponent(s.id)}" title="Correct this lecture">${fmtDayMonth(s.date)}<small>${fmtTime(s.start)}</small></a>` : html`${fmtDayMonth(s.date)}<small>${fmtTime(s.start)}</small>`}</th>`)}<th scope="col" class="sum month">This Month</th><th scope="col" class="sum all">Overall</th></tr></thead>
        <tbody>${roster(current()).map(st => html`<tr><th scope="row" title="${st.prn}"><span class="prn-full">${st.prn}</span><span class="prn-short">…${st.prn.slice(-4)}</span></th><td class="name" title="${st.name}">${st.name}</td>${list.map(s => {
          const status = s.marks[st.prn], [mark, label] = CELL[status] || ['–', 'No record'];
          const tip = status === 'leave' ? s.notes?.[st.prn] || 'Approved leave' : label;
          return html`<td class="r-${status} ${isExtra(s) ? 'extra' : ''}" title="${tip}" aria-label="${label}: ${tip}" ${status === 'leave' ? 'tabindex="0"' : ''}>${mark}</td>`;
        })}<td class="sum month">${monthPercent(st.prn)}</td><td class="sum all ${stats(st.prn, current()).status}">${overall(stats(st.prn, current()))}</td></tr>`)}</tbody></table></div>` : empty('calendar-x', 'No lectures recorded', 'Finalised sessions for this subject appear here.')}`);
    const box = $('.register', el); if (!box) return;
    box.style.setProperty('--prn-w', `${$('th', box).offsetWidth}px`); // the name column sticks right after the PRN
    // wide screens open at the newest dates; phones open at the names
    box.scrollLeft = matchMedia('(max-width: 700px)').matches ? 0 : box.scrollWidth;
  }
  el.addEventListener('click', e => {
    if (!e.target.closest('#csv')) return;
    const list = held().filter(s => !month || monthKey(s.date) === month);
    const cell = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const rows = [['PRN', 'Name', ...list.map(s => `${s.date} ${s.start}`), 'This Month %', 'Overall %', 'With leave %', 'Status'],
      ...roster(current()).map(x => [x.prn, x.name, ...list.map(s => CELL[s.marks[x.prn]]?.[0] || ''), monthPercent(x.prn), ...(r => [formatPercent(r.percent), formatPercent(r.withLeave), STATUS[r.status]])(stats(x.prn, current()))])];
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv' })), download: `attendance-${current()}-${month || 'semester'}.csv` });
    a.click(); URL.revokeObjectURL(a.href);
  });
  el.addEventListener('change', e => {
    if (e.target.id === 'subject') { chosen = e.target.value; month = undefined; }
    if (e.target.id === 'month') month = e.target.value;
    draw();
  });
  draw();
}

export function studentsPage({ el, params }) {
  if (params.get('subject')) chosen = params.get('subject');
  let q = '', low = false;
  set(el, html`${pageHead('Students', 'Select a name to see attendance history')}
    <div class="toolbar">${picker()}<label class="search"><span class="sr-only">Search</span><input id="q" type="search" placeholder="Search name or PRN"></label><label><input type="checkbox" id="low"> Below 75% only</label></div>
    <section class="card" id="list"></section>`);
  function draw() {
    const c = subject(current());
    const rows = roster(c.id).filter(s => `${s.name} ${s.prn}`.toLowerCase().includes(q) && (!low || ['leave', 'detained'].includes(stats(s.prn, c.id).status)));
    set($('#list', el), rows.length ? html`<div class="table-wrap"><table class="table"><thead><tr><th>PRN</th><th>Name</th><th>Division / Batch</th><th>Total attendance</th><th>Status</th></tr></thead><tbody>
      ${rows.map(s => { const r = stats(s.prn, c.id); return html`<tr><td>${s.prn}</td><td><button class="link-btn" data-prn="${s.prn}">${s.name}</button></td><td>${s.division} / ${s.batch || '-'}</td>
        <td>${r.attended}/${r.conducted} (${formatPercent(r.percent)})</td><td class="${r.status}">${STATUS[r.status]}${r.status === 'leave' ? ` (${formatPercent(r.withLeave)})` : ''}</td></tr>`; })}</tbody></table></div>` : empty('search-x', 'No students found', 'Change the subject or search.'));
  }
  el.addEventListener('input', e => { if (e.target.id === 'q') q = e.target.value.trim().toLowerCase(); else if (e.target.id === 'low') low = e.target.checked; else chosen = e.target.value; draw(); });
  el.addEventListener('click', e => { const b = e.target.closest('[data-prn]'); if (b) openStudent(b.dataset.prn, current()); });
  draw();
}
