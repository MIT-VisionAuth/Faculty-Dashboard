/* Application shell: sidebar, top bar, menus. Based on the student portal shell. */
import { html, $, $$, prefs, initials } from './utils.js';
import { set, icon, paintIcons } from './ui.js';
import { startRouter, refresh } from './router.js';
import { applyTheme, logout } from './auth.js';
import { db, ME, pending } from './data.js';
import { overview } from './overview.js';
import { takePage, recordsPage } from './attendance.js';
import { studentsPage } from './students.js';
import { timetablePage, requestsPage, datasetsPage, noticesPage } from './manage.js';
import { reportsPage } from './reports.js';
import { profilePage, settingsPage } from './settings.js';

const NAV = [['overview', 'Overview', 'layout-dashboard'], ['take', 'Take Attendance', 'scan-face'], ['records', 'Attendance Records', 'calendar-check'],
  ['students', 'Students', 'users'], ['timetable', 'My Timetable', 'calendar-days'], ['requests', 'Student Requests', 'inbox'],
  ['datasets', 'Face Datasets', 'shield-check'], ['reports', 'Reports', 'file-text'], ['notices', 'Announcements', 'megaphone'],
  ['profile', 'My Profile', 'user-round'], ['settings', 'Settings', 'settings']];
const PAGES = { overview, take: takePage, records: recordsPage, students: studentsPage, timetable: timetablePage, requests: requestsPage,
  datasets: datasetsPage, reports: reportsPage, notices: noticesPage, profile: profilePage, settings: settingsPage };
const ROUTES = Object.fromEntries(NAV.map(([id, title]) => [id, { title, render: PAGES[id] }]));

const shell = $('#shell');
const sidebar = $('#sidebar');
const mobile = matchMedia('(max-width: 900px)');

set($('#nav'), html`${NAV.map(([id, label, ic]) => html`<li><a href="#/${id}" data-nav="${id}" data-tooltip="${label}">${icon(ic)}<span class="label">${label}</span>${id === 'requests' ? html`` : ''}</a></li>`)}`);

/* Sidebar collapse (desktop/tablet) and drawer (mobile) */
function setCollapsed(on, save = true) {
  shell.classList.toggle('collapsed', on);
  const b = $('#collapse-btn');
  b.setAttribute('aria-expanded', !on);
  b.setAttribute('aria-label', on ? 'Expand sidebar' : 'Collapse sidebar');
  set(b, html`${icon(on ? 'panel-left-open' : 'panel-left-close')}<span class="label">Collapse</span>`);
  if (save) prefs.set('sidebar', on ? 'collapsed' : 'open');
}
function setDrawer(open) {
  shell.classList.toggle('drawer-open', open);
  $('#menu-btn').setAttribute('aria-expanded', open);
  sidebar.inert = mobile.matches && !open;
  $('#content').inert = mobile.matches && open;
  if (open) $('#nav a').focus();
}
$('#collapse-btn').addEventListener('click', () => setCollapsed(!shell.classList.contains('collapsed')));
$('#menu-btn').addEventListener('click', () => setDrawer(true));
$('#scrim').addEventListener('click', () => { setDrawer(false); $('#menu-btn').focus(); });
$('#nav').addEventListener('click', () => { if (mobile.matches) setDrawer(false); });
mobile.addEventListener('change', () => setDrawer(false));
setCollapsed(prefs.get('sidebar', matchMedia('(max-width: 1100px)').matches ? 'collapsed' : 'open') === 'collapsed', false);
setDrawer(false);

/* Top bar menus */
const menus = [['#bell', '#bell-pop'], ['#avatar-btn', '#user-pop']];
function closeMenus(except) {
  menus.forEach(([b, p]) => { if (p !== except) { $(p).hidden = true; $(b).setAttribute('aria-expanded', 'false'); } });
}
menus.forEach(([b, p]) => $(b).addEventListener('click', async () => {
  const open = $(p).hidden;
  closeMenus(p);
  $(p).hidden = !open;
  $(b).setAttribute('aria-expanded', open);
  if (open && p === '#bell-pop') drawBell();
}));
function drawBell() {
  const p = pending();
  const items = [[p.requests.length, 'student requests waiting', 'requests'], [p.datasets.length, 'face datasets to review', 'datasets'], [p.drafts.length, 'draft sessions to finalise', 'records']].filter(i => i[0]);
  set($('#bell-pop'), items.length ? html`${items.map(([n, text, to]) => html`<a class="pop-foot" href="#/${to}">${n} ${text}</a>`)}` : html`<p class="pad muted">Nothing needs your attention.</p>`);
}
function badges() {
  const p = pending(), n = p.requests.length + p.datasets.length + p.drafts.length;
  $$('[data-unread]').forEach(el => { el.textContent = n; el.hidden = !n; });
}
document.addEventListener('click', e => {
  if (!e.target.closest('.menu-wrap') && e.target.isConnected) closeMenus();
  if (e.target.closest('.popover a')) closeMenus();
  if (e.target.closest('[data-logout-shell]')) { closeMenus(); logout(); }
  document.querySelectorAll('details.filter[open]').forEach(d => { if (e.target.isConnected && !d.contains(e.target)) d.open = false; });
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  const open = menus.find(([, p]) => !$(p).hidden);
  if (open) { closeMenus(); $(open[0]).focus(); }
  if (shell.classList.contains('drawer-open')) { setDrawer(false); $('#menu-btn').focus(); }
});

$('#theme-btn').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
$('#theme-btn').addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
$('#refresh-btn').addEventListener('click', () => refresh());
$('#skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });
window.addEventListener('va:changed', badges);
window.addEventListener('va:theme', () => { if (/^#?\/?(overview)?$/.test(location.hash)) refresh(); });
window.addEventListener('offline', () => { $('#offline').hidden = false; });
window.addEventListener('online', () => { $('#offline').hidden = true; });

const cfg = window.VISIONAUTH_CONFIG;
$('#demo-flag').hidden = cfg.mode !== 'demo';
$('#term').textContent = `AY ${cfg.academicYear} · ${cfg.className}`;
$('#avatar-btn .avatar').textContent = initials(ME.name.replace('Dr. ', ''));
$('#who').textContent = ME.name;
$('#institution').textContent = cfg.institution;
$('#version').textContent = `Version ${cfg.appVersion}`;
applyTheme();

startRouter(ROUTES, (name, route) => {
  $$('[data-nav]').forEach(a => a.dataset.nav === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const title = route?.title || 'Not found';
  $('#crumb').textContent = title;
  document.title = `${title} · VisionAuth Faculty Portal`;
  closeMenus();
  badges();
  paintIcons();
});
