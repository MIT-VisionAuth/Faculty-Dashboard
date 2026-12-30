/* Home: next lecture and the weekly schedule with each lecture's attendance state. */
import { html, $ } from './utils.js';
import { set, icon, dialog } from './ui.js';
import { fmtTime, fmtDayMonth, fmtWeekday, todayISO, weekStart, addDays } from './calendar.js';
import { PERIODS } from './periods.js';
import { openPanel } from './panel.js';
import { db, init, demo, SUBJECTS, TIMETABLE, subject, roster, sessionId, weekday, holiday, classLabel, isExtra, editable } from './data.js';

let week = 0, division = ''; // kept across automatic refreshes
const lunch = PERIODS.find(p => p[2] === 'Lunch Break');
const minutes = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const clock = () => new Date().toTimeString().slice(0, 5);
const slots = date => (holiday(date) ? [] : [...(TIMETABLE[weekday(date)] || [])].sort((a, b) => a[1].localeCompare(b[1])));
/* Face recognition happens in the Attendance Portal. */
const portal = q => {
  const c = q.subject && subject(q.subject);
  const full = c ? { ...q, subject: c.code || c.id, name: c.name, dept: c.dept || '', year: c.year || '', division: c.division, batch: c.batch || '' } : q;
  if (demo) full.demo = '1'; // the portal must not write demo lectures to Supabase
  return `${window.VISIONAUTH_CONFIG.attendancePortalUrl}?${new URLSearchParams(full)}`;
};
// Demo mode has no time rule. Live mode: a lecture can be marked once it has started.
const started = (date, start) => demo || date < todayISO() || (date === todayISO() && start <= clock());
const markDate = date => (date > todayISO() ? todayISO() : date); // attendance is never dated in the future
const find = (date, [id, start]) => db.sessions.find(s => s.id === sessionId(date, id, start) && s.finalized);

function nextLecture() {
  for (let n = 0; n < 14; n++) {
    const date = addDays(todayISO(), n);
    const slot = slots(date).find(s => (n || s[2] > clock()) && !find(date, s));
    if (slot) return { date, n, slot };
  }
}

function banner(x) {
  if (!x) return html`<section class="next"><h2>No lectures scheduled</h2></section>`;
  const [id, start, end, room] = x.slot, c = subject(id), wait = minutes(start) - minutes(clock());
  const when = x.n ? (x.n === 1 ? 'Tomorrow' : `${fmtWeekday(x.date)}, ${fmtDayMonth(x.date)}`)
    : wait <= 0 ? 'Happening now' : wait < 60 ? `Happening next (in ${wait} mins)` : 'Later today';
  return html`<section class="next" aria-label="Next lecture"><span class="next-tag">Next lecture</span>
    <div><p class="when ${x.n || wait >= 60 ? '' : 'live'}">${when} · ${fmtTime(start)} to ${fmtTime(end)}</p><h2>${c.name}</h2>
      <p class="meta">${c.type} · ${classLabel(c)} · Room ${room || 'not set'} · ${roster(id).length} students</p></div>
    <div class="next-actions">${started(x.date, start)
      ? html`<a class="btn btn-primary" href="${portal({ subject: id, date: markDate(x.date), start })}">${icon('scan-face')}Take attendance</a>`
      : html`<button class="btn btn-primary" disabled title="Available when the lecture starts">${icon('scan-face')}Take attendance (from ${fmtTime(start)})</button>`}
      <a class="btn" href="#/students?subject=${id}">View roster</a></div></section>`;
}

const who = c => `${c.short} · ${c.batch ? `Batch ${c.batch}` : `Div ${c.division}`}`;
const present = s => { const m = Object.values(s.marks); return `${m.filter(v => v !== 'absent').length}/${m.length}`; };

/* A marked lecture: dashed green while editable, solid green once locked. */
function marked(s, extra) {
  const c = subject(s.subjectId), open = editable(s);
  const body = html`<strong>${who(c)}</strong><span>${extra ? 'Extra' : s.room} · ✓ ${present(s)}</span>`;
  const cls = `slot done ${open ? 'open' : ''} ${extra ? 'extra' : ''}`;
  return open ? html`<a class="${cls}" href="#/take?id=${encodeURIComponent(s.id)}" title="Editable for 36 hours. Select to correct.">${body}</a>`
    : html`<div class="${cls}" title="Marked and confirmed">${body}</div>`;
}

function card(date, s, next) {
  const [id, start, end, room] = s, done = find(date, s);
  if (done) return marked(done);
  const past = date < todayISO() || (date === todayISO() && end <= clock());
  const isNext = next && next.date === date && next.slot === s;
  return html`<div class="slot ${isNext ? 'next' : past ? 'pending' : ''}" title="${isNext ? 'Next session' : past ? 'Attendance pending' : ''}"><strong>${who(subject(id))}</strong><span>${room}${past ? ' · Pending' : ''}</span>
    ${started(date, start) ? html`<a class="btn btn-small ${isNext ? 'btn-primary' : ''}" href="${portal({ subject: id, date: markDate(date), start })}">Take attendance</a>` : ''}</div>`;
}

/* Extra lecture: any time of day, outside the timetable. */
function createSession(box) {
  const date = todayISO(), periods = PERIODS.filter(p => p[2] === undefined);
  // periods not already used by this class today, by the timetable or by a saved lecture
  const free = id => periods.filter(([t]) => !slots(date).some(s => s[0] === id && s[1] === t)
    && !db.sessions.some(s => s.finalized && s.date === date && s.subjectId === id && s.start === t));
  const d = dialog({
    title: 'Create session',
    body: html`<p class="muted">Extra lecture for today, ${fmtDayMonth(date)}.</p>
      <div class="field"><label for="x-class">Class</label><select id="x-class">${SUBJECTS.map(s => html`<option value="${s.id}">${s.name} (${classLabel(s)})</option>`)}</select></div>
      <div class="field"><label for="x-start">Period</label><select id="x-start"></select></div>`,
    footer: html`<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-start-extra>Take attendance</button>`
  });
  const cls = $('#x-class', d.el), time = $('#x-start', d.el), go = $('[data-start-extra]', d.el);
  const fill = () => {
    const list = free(cls.value), now = list.filter(([t]) => t <= clock()).at(-1) || list[0];
    set(time, html`${list.map(([t, end]) => html`<option value="${t}" ${t === now[0] ? 'selected' : ''}>${fmtTime(t)} to ${fmtTime(end)}</option>`)}`);
    go.disabled = !list.length;
  };
  cls.addEventListener('change', fill);
  go.addEventListener('click', () => {
    const q = { subject: cls.value, date, start: time.value, extra: '1' };
    d.close();
    openPanel(box, Object.fromEntries(new URL(portal(q)).searchParams));
  });
  fill();
}

export function homePage({ el }) {
  function draw() {
    const today = todayISO(), sunday = weekday(today) === 0;
    const monday = addDays(weekStart(sunday ? addDays(today, 1) : today), week * 7);
    const days = Array.from({ length: 6 }, (_, i) => addDays(monday, i));
    const next = nextLecture(), mine = s => !division || subject(s[0]).division === division;
    const cols = PERIODS.filter(p => p[2] !== ''); // includes lunch and short breaks
    // column of a start time: the last teaching period that has begun by then
    const col = t => Math.max(0, cols.findLastIndex(p => p[2] === undefined && p[0] <= t));
    const left = $('.week-wrap', el)?.scrollLeft || 0;
    // three boxes, so redrawing the banner and timetable never reloads the camera in the middle
    if (!$('[data-banner]', el)) set(el, html`<div data-banner></div><div data-take></div><div data-sched></div>`);
    set($('[data-banner]', el), banner(next));
    set($('[data-sched]', el), html`<section class="schedule"><header><h2>Weekly schedule (${fmtDayMonth(days[0])} to ${fmtDayMonth(days[5])})</h2>
        <button class="btn btn-small" data-week="-1" aria-label="Previous week">‹</button><button class="btn btn-small" data-week="1" aria-label="Next week">›</button>
        <select id="division" aria-label="Division"><option value="">All my divisions</option>${[...new Set(SUBJECTS.map(s => s.division))].sort().map(d => html`<option value="${d}" ${d === division ? 'selected' : ''}>Division ${d}</option>`)}</select>
        <span class="key"><i></i>Confirmed <i class="open"></i>Editable</span>
        <button type="button" class="btn btn-primary create-session" data-create>+ Create session</button></header>
        <div class="week-wrap" tabindex="0" role="region" aria-label="Weekly schedule"><table class="wk-table">
          <colgroup><col class="c-day">${cols.map(p => html`<col class="${p[2] ? 'c-break' : 'c-slot'}">`)}</colgroup>
          <thead><tr><th scope="col">Day / Time</th>${cols.map(p => html`<th scope="col" data-start="${p[0]}">${fmtTime(p[0])}<small>${p[2] ? fmtTime(p[1]) : `to ${fmtTime(p[1])}`}</small></th>`)}</tr></thead>
          <tbody>${days.map((d, row) => html`<tr class="${d === today ? 'today' : ''}"><th scope="row">${fmtWeekday(d)}<small>${holiday(d) || (d === today ? `Today, ${fmtDayMonth(d)}` : fmtDayMonth(d))}</small></th>${cols.map((p, n) => {
            if (p[2]) return row ? '' : html`<td class="break" rowspan="6">${p[2].replace(' - ', ' ')}</td>`;
            const here = t => col(t) === n;
            return html`<td>${slots(d).filter(s => mine(s) && here(s[1])).map(s => card(d, s, next))}${db.sessions.filter(s => s.date === d && s.finalized && isExtra(s) && mine([s.subjectId]) && here(s.start)).map(s => marked(s, true))}</td>`;
          })}</tr>`)}</tbody></table></div></section>`);
    window.lucide?.createIcons();
    // Columns up to 16:50 fill the width; later ones slide into view.
    const wrap = $('.week-wrap', el), table = $('.wk-table', el);
    const fit = () => {
      const slotCount = cols.filter(p => !p[2]).length, breaks = cols.length - slotCount;
      const fixed = 76 + 40 * breaks;
      const unit = Math.max(96, (wrap.clientWidth - fixed) / 8);
      table.querySelectorAll('col.c-slot').forEach(c => { c.style.width = `${unit}px`; });
      table.style.width = `${fixed + unit * slotCount}px`;
      // share the remaining screen height between the six days
      const free = innerHeight - ($('tbody', table).getBoundingClientRect().top + scrollY) - ($('footer')?.offsetHeight || 36) - 16;
      table.style.setProperty('--row', `${Math.max(58, Math.floor(free / 6))}px`);
    };
    fit(); wrap.scrollLeft = left;
  }
  el.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a?.getAttribute('href').startsWith(window.VISIONAUTH_CONFIG.attendancePortalUrl)) return;
    e.preventDefault();
    openPanel($('[data-take]', el), Object.fromEntries(new URL(a.href).searchParams));
  });
  el.addEventListener('click', e => { if (e.target.closest('[data-create]')) createSession($('[data-take]', el)); });
  const saved = async () => {
    if (!el.isConnected) return window.removeEventListener('va:saved', saved);
    try { if (!demo) await init(); draw(); } catch (error) { console.warn('Refresh failed:', error.message); }
  };
  window.addEventListener('va:saved', saved);
  el.addEventListener('click', e => { const b = e.target.closest('[data-week]'); if (b) { week += +b.dataset.week; draw(); $(`[data-week="${b.dataset.week}"]`, el).focus(); } });
  el.addEventListener('change', e => { if (e.target.id === 'division') { division = e.target.value; draw(); } });
  const timer = setInterval(() => { if (!el.isConnected || !$('.wk-table', el)) return clearInterval(timer); if (!el.contains(document.activeElement)) draw(); }, 60000);
  draw();
}
