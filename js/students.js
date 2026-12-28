/* Side panel: one student's history in one subject. */
import { html } from './utils.js';
import { dialog, statusBadge } from './ui.js';
import { formatPercent } from './calc.js';
import { fmtDate, fmtTime } from './calendar.js';
import { student, subject, stats, sorted, STATUS } from './data.js';

export function openStudent(prn, subjectId) {
  const s = student(prn); if (!s) return;
  const r = stats(prn, subjectId);
  const list = sorted().reverse().filter(x => x.finalized && x.subjectId === subjectId && x.marks[prn]);
  dialog({
    title: s.name, side: true,
    body: html`<p class="muted">${s.prn}<br><a href="mailto:${s.email}">${s.email}</a></p>
      <h3>${subject(subjectId).name}: ${formatPercent(r.percent)} (${r.attended}/${r.conducted})</h3>
      <p><strong>${STATUS[r.status]}</strong>${r.status === 'leave' || r.status === 'detained' ? `: ${formatPercent(r.withLeave)} with approved leave` : ''}</p>
      <ul class="list">${list.map(x => html`<li><div><span>${fmtDate(x.date)}, ${fmtTime(x.start)}</span>${x.marks[prn] === 'leave' ? html`<span class="muted small">${x.notes?.[prn] || 'Approved leave'}</span>` : ''}</div>${statusBadge(x.marks[prn])}</li>`)}</ul>`
  });
}
