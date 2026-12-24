import { html, $, csvCell, download } from './utils.js';
import { set, icon, pageHead, empty, toast } from './ui.js';
import { formatPercent } from './calc.js';
import { todayISO, addDays, fmtDayMonth, fmtDate } from './calendar.js';
import { db, SUBJECTS, subject, stats, sorted } from './data.js';
import { summarize } from './calc.js';

const script = src => new Promise((res, rej) => {
  if (document.querySelector(`script[src="${src}"]`)) return res();
  const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { s.remove(); rej(new Error(src)); }; document.head.append(s);
});

export function reportsPage({ el }) {
  const f = { type: 'register', subjectId: SUBJECTS[0].id, from: addDays(todayISO(), -45), to: todayISO() };
  const sessions = () => sorted().filter(s => s.finalized && s.subjectId === f.subjectId && s.date >= f.from && s.date <= f.to);
  function table() {
    const list = sessions();
    const rows = db.students.map(s => ({ s, ...summarize(list.map(x => ({ status: x.marks[s.prn], finalized: true })), db.policy.leavePolicy) }));
    if (f.type === 'register') return { head: ['Student', ...list.map(x => `${fmtDayMonth(x.date)} ${x.start}`), '%'],
      body: rows.map(r => [r.s.name, ...list.map(x => ({ present: 'P', absent: 'A', leave: 'L' })[x.marks[r.s.prn]] || '-'), formatPercent(r.percent)]) };
    const picked = f.type === 'defaulters' ? rows.filter(r => r.percent !== null && r.percent < db.policy.threshold) : rows;
    return { head: ['Student', 'PRN', 'Attended', 'Conducted', 'Percentage'], body: picked.map(r => [r.s.name, r.s.prn, r.attended, r.conducted, formatPercent(r.percent)]) };
  }
  const title = () => `${{ register: 'Attendance register', summary: 'Attendance summary', defaulters: 'Defaulter list' }[f.type]} - ${subject(f.subjectId).name}`;
  function draw() {
    const t = table();
    set(el, html`${pageHead('Reports', `${sessions().length} finalised sessions`, html`<button class="btn" data-act="csv">${icon('download')}CSV</button><button class="btn" data-act="pdf">${icon('file-text')}PDF</button><button class="btn" data-act="print">${icon('printer')}Print</button>`)}
      <section class="card no-print"><div class="form-grid">
        <div class="field"><label for="type">Report</label><select id="type">${[['register', 'Register'], ['summary', 'Summary'], ['defaulters', 'Defaulters']].map(([v, l]) => html`<option value="${v}" ${v === f.type ? 'selected' : ''}>${l}</option>`)}</select></div>
        <div class="field"><label for="subjectId">Subject</label><select id="subjectId">${SUBJECTS.map(x => html`<option value="${x.id}" ${x.id === f.subjectId ? 'selected' : ''}>${x.name}</option>`)}</select></div>
        <div class="field"><label for="from">From</label><input type="date" id="from" value="${f.from}"></div>
        <div class="field"><label for="to">To</label><input type="date" id="to" value="${f.to}"></div></div></section>
      <section class="card"><h2>${title()}</h2><p class="muted small">${fmtDate(f.from)} to ${fmtDate(f.to)}</p>
        ${t.body.length && sessions().length ? html`<div class="table-wrap"><table class="table register"><thead><tr>${t.head.map(h => html`<th>${h}</th>`)}</tr></thead><tbody>${t.body.map(r => html`<tr>${r.map(c => html`<td>${c}</td>`)}</tr>`)}</tbody></table></div>`
          : empty('file-search', 'Nothing to report', 'No matching records in this range.')}</section>`);
  }
  el.addEventListener('change', e => { f[e.target.id] = e.target.value; draw(); });
  el.addEventListener('click', async e => {
    const act = e.target.closest('[data-act]')?.dataset.act; if (!act) return;
    if (act === 'print') return window.print();
    const t = table(), name = `${f.type}-${f.subjectId}-${f.to}`;
    if (act === 'csv') return download(`${name}.csv`, [t.head, ...t.body].map(r => r.map(csvCell).join(',')).join('\r\n'), 'text/csv');
    try {
      await script('./assets/vendor/jspdf.umd.min.js'); await script('./assets/vendor/jspdf.plugin.autotable.min.js');
      const doc = new window.jspdf.jsPDF({ orientation: 'landscape' });
      doc.text(title(), 14, 14);
      doc.autoTable({ head: [t.head], body: t.body, startY: 20, styles: { fontSize: 7 }, headStyles: { fillColor: [91, 33, 182] }, horizontalPageBreak: true, horizontalPageBreakRepeat: 0 });
      doc.save(`${name}.pdf`);
    } catch { toast('The PDF could not be created.', 'error'); }
  });
  draw();
}
