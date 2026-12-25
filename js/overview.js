import { html } from './utils.js';
import { set, icon, empty, badge, progress } from './ui.js';
import { attendanceChart } from './charts.js';
import { formatPercent } from './calc.js';
import { todayISO, weekStart, fmtLong, fmtDayMonth, fmtTime } from './calendar.js';
import { db, ME, TIMETABLE, subject, stats, classPercent, pending, sorted, sessionId, weekday, holiday } from './data.js';

export function overview({ el }) {
  const today = todayISO(), t = db.policy.threshold, p = pending();
  const hour = new Date().getHours();
  const done = sorted().filter(s => s.finalized);
  const low = db.students.map(s => ({ s, ...stats(s.prn) })).filter(r => r.band === 'low').sort((a, b) => a.percent - b.percent);
  const off = holiday(today);
  const classes = off ? [] : TIMETABLE[weekday(today)] || [];
  const weeks = [...new Set(done.map(s => weekStart(s.date)))];
  const trend = weeks.map(w => classPercent(done.filter(s => weekStart(s.date) === w)));
  const stat = (ic, label, value, note, tone = '') => html`<div class="stat ${tone}"><span class="stat-label">${icon(ic)}${label}</span><strong>${value}</strong><small>${note}</small></div>`;

  set(el, html`
    <div class="page-head"><div><h1>${hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}, ${ME.first}</h1><p class="muted">${fmtLong(today)} · ${window.VISIONAUTH_CONFIG.className}</p></div>
      <div class="page-actions"><a class="btn btn-primary" href="#/take">${icon('scan-face')}Take attendance</a></div></div>
    <section class="stats four" aria-label="Summary">
      ${stat('percent', 'Class attendance', formatPercent(classPercent(done)), `Requirement ${t}%`)}
      ${stat('users', 'Students', db.students.length, 'Enrolled')}
      ${stat('calendar-check', 'Sessions', done.length, 'Finalised')}
      ${stat('triangle-alert', 'Below requirement', low.length, 'Students', low.length ? 'tone-low' : '')}
      ${stat('inbox', 'To review', p.requests.length + p.datasets.length, 'Requests and datasets', p.requests.length ? 'tone-warn' : '')}
    </section>
    <div class="grid dash">
      <section class="card span-2"><header class="card-head"><h2>Weekly class attendance</h2></header>
        <div class="chart"><canvas id="trend" role="img" aria-label="Weekly class attendance, latest ${formatPercent(trend.at(-1) ?? null)}"></canvas></div></section>
      <section class="card overall"><header class="card-head"><h2>Overall attendance</h2></header>
        ${progress(classPercent(done), db.policy, 'Overall class attendance')}<p class="muted small">${done.length} finalised sessions</p></section>
      <section class="card"><header class="card-head"><h2>Today's classes</h2></header>
        ${classes.length ? html`<ul class="list">${classes.map(([id, start, , room]) => {
          const s = db.sessions.find(x => x.id === sessionId(today, id, start));
          return html`<li><div><strong>${subject(id).name}</strong><span class="muted small">${fmtTime(start)} · ${room}</span></div>
            ${s?.finalized ? badge('good', 'Done') : html`<a class="btn btn-small" href="#/take?subject=${id}&start=${start}">${s ? 'Resume' : 'Take'}</a>`}</li>`;
        })}</ul>` : empty(off ? 'party-popper' : 'coffee', off ? `Holiday: ${off}` : 'No classes today', 'You can still record an extra class.')}</section>
      <section class="card span-2"><header class="card-head"><h2>Students needing attention</h2><a class="link" href="#/students?filter=low">View all</a></header>
        ${low.length ? html`<ul class="list">${low.slice(0, 5).map(r => html`<li><div><a class="strong" href="#/students?prn=${r.s.prn}">${r.s.name}</a><span class="muted small">${r.attended}/${r.conducted} attended</span></div>${badge('low', formatPercent(r.percent))}</li>`)}</ul>`
          : empty('check-circle-2', 'Everyone is on track', `No student is below ${t}%.`)}</section>
      <section class="card full"><header class="card-head"><h2>Pending work</h2></header><ul class="list">
        <li><a href="#/requests">Student requests</a>${badge(p.requests.length ? 'warn' : 'good', p.requests.length)}</li>
        <li><a href="#/datasets">Face datasets</a>${badge(p.datasets.length ? 'warn' : 'good', p.datasets.length)}</li>
        <li><a href="#/records">Draft sessions</a>${badge(p.drafts.length ? 'warn' : 'good', p.drafts.length)}</li></ul></section>
    </div>`);
  if (trend.length) attendanceChart(el.querySelector('#trend'), { labels: weeks.map(fmtDayMonth), values: trend, threshold: t, label: 'Class' });
}
