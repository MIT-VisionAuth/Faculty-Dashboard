/* Application shell: sidebar, top bar, menus. Same behaviour as the student portal. */
import { html, $, $$, prefs, initials } from './utils.js';
import { paintIcons, set, icon } from './ui.js';
import { startRouter, refresh } from './router.js';
import { applyTheme, logout, signIn } from './auth.js';
import { db, ME, init, pending, demo } from './data.js';
import { sb } from './api.js';
import { overview } from './overview.js';
import { takePage, recordsPage } from './attendance.js';
import { studentsPage } from './students.js';
import { timetablePage, requestsPage, datasetsPage, noticesPage } from './manage.js';
import { reportsPage } from './reports.js';
import { profilePage, settingsPage } from './settings.js';

const NAV = [['overview', 'Home', 'house'], ['take', 'Take Attendance', 'scan-face'], ['records', 'Attendance Records', 'calendar-check'],
  ['students', 'Students', 'users'], ['timetable', 'My Timetable', 'calendar-days'], ['requests', 'Student Requests', 'inbox'],
  ['datasets', 'Face Datasets', 'shield-check'], ['reports', 'Reports', 'file-text'], ['notices', 'Announcements', 'megaphone']];
const PAGES = { overview, take: takePage, records: recordsPage, students: studentsPage, timetable: timetablePage, requests: requestsPage,
  datasets: datasetsPage, reports: reportsPage, notices: noticesPage, profile: profilePage, settings: settingsPage };
const TITLES = { ...Object.fromEntries(NAV), profile: 'My Profile', settings: 'Settings', notifications: 'Notifications' };
const ROUTES = Object.fromEntries(Object.entries(PAGES).map(([id, render]) => [id, { title: TITLES[id], render }]));
ROUTES.notifications = { title: 'Notifications', render: ({ el }) => {
  const p = pending();
  const items = [[p.requests.length, 'student requests waiting', 'requests'], [p.datasets.length, 'face datasets to review', 'datasets'], [p.drafts.length, 'draft sessions to finalise', 'records']].filter(i => i[0]);
  set(el, html`<div class="page-head"><h1>Notifications</h1></div><section class="card">${items.length
    ? html`<ul class="list">${items.map(([n, text, to]) => html`<li><a href="#/${to}">${n} ${text}</a></li>`)}</ul>` : html`<p class="muted">Nothing needs your attention.</p>`}</section>`);
} };

const shell = $('#shell');
const sidebar = $('#sidebar');
const mobile = matchMedia('(max-width: 900px)');

set($('#nav'), html`${NAV.map(([id, label, ic]) => html`<li><a href="#/${id}" data-nav="${id}" data-tooltip="${label}">${icon(ic)}<span class="label">${label}</span></a></li>`)}`);

/* Desktop: icons only, opening on hover or keyboard focus, unless pinned. Mobile: drawer. */
let pinned = prefs.get('pinned', 'false') === 'true';
let peek = false;
set($('#pin-btn'), html`${icon('pin')}<span class="label"></span>`);
function drawSidebar() {
  shell.classList.toggle('pinned', pinned);
  shell.classList.toggle('collapsed', !pinned && !peek);
}
function setPinned(on) {
  pinned = on;
  const b = $('#pin-btn'), label = on ? 'Unpin sidebar' : 'Pin sidebar';
  b.setAttribute('aria-pressed', on);
  b.querySelector('.label').textContent = label; // only the text changes, so hover tracking is not lost
  drawSidebar();
}
const setPeek = on => { peek = on; drawSidebar(); };
function setDrawer(open) {
  shell.classList.toggle('drawer-open', open);
  $('#menu-btn').setAttribute('aria-expanded', open);
  sidebar.inert = mobile.matches && !open;
  $('#content').inert = mobile.matches && open;
  if (open) $('#nav a').focus();
}
$('#pin-btn').addEventListener('click', () => { setPinned(!pinned); prefs.set('pinned', pinned); });
sidebar.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') setPeek(true); });
sidebar.addEventListener('pointerleave', () => setPeek(false));
sidebar.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) setPeek(true); });
sidebar.addEventListener('focusout', e => { if (!sidebar.contains(e.relatedTarget)) setPeek(false); });
$('#menu-btn').addEventListener('click', () => setDrawer(true));
$('#scrim').addEventListener('click', () => { setDrawer(false); $('#menu-btn').focus(); });
$('#nav').addEventListener('click', () => { if (mobile.matches) setDrawer(false); });
mobile.addEventListener('change', () => setDrawer(false));
setPinned(pinned);
setDrawer(false);

function toggleMenu(open) {
  $('#profile-menu').hidden = !open;
  $('#profile-btn').setAttribute('aria-expanded', open);
}
document.addEventListener('click', e => {
  if (e.target.closest('#profile-btn')) toggleMenu($('#profile-menu').hidden);
  else if (!e.target.closest('#profile-menu') || e.target.closest('a, button')) toggleMenu(false);
  if (e.target.closest('[data-logout-shell]')) logout();
  document.querySelectorAll('details.filter[open]').forEach(d => { if (e.target.isConnected && !d.contains(e.target)) d.open = false; });
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (!$('#profile-menu').hidden) { toggleMenu(false); $('#profile-btn').focus(); }
  if (peek) setPeek(false);
  if (shell.classList.contains('drawer-open')) { setDrawer(false); $('#menu-btn').focus(); }
});

$('#refresh-btn').addEventListener('click', async () => { if (!demo) await init(); await refresh(); badges(); });
$('#skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });
function badges() {
  const p = pending(), n = p.requests.length + p.datasets.length + p.drafts.length;
  $$('[data-unread]').forEach(el => { el.textContent = n; el.hidden = !n; });
}
window.addEventListener('va:changed', badges);
window.addEventListener('va:theme', () => { if (/^#?\/?(overview)?$/.test(location.hash)) refresh(); });
window.addEventListener('offline', () => { $('#offline').hidden = false; });
window.addEventListener('online', () => { $('#offline').hidden = true; });
$('#institution').textContent = window.VISIONAUTH_CONFIG.institution;
applyTheme();

/* Nothing is shown until the visitor is signed in with the faculty role. */
async function allowed() {
  if (demo) return true;
  const { data } = await sb.auth.getUser();
  if (!data.user) return signIn();
  if (data.user.app_metadata?.role !== 'faculty') return location.replace(window.VISIONAUTH_CONFIG.studentDashboardUrl);
  return true;
}
sb?.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') signIn(); });
try {
  if (await allowed()) {
    await init();
    shell.hidden = false;
    $('#sample-flag').hidden = !demo;
    $('#avatar').textContent = initials(ME.name);
    $('#who').textContent = ME.name;
    set($('#context'), html`${ME.context.map(v => html`<li>${v}</li>`)}`);
    startRouter(ROUTES, (name, route) => {
      $$('[data-nav]').forEach(a => a.dataset.nav === name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
      const title = route?.title || 'Not found';
      $('#crumb').textContent = title;
      document.title = `${title} · VisionAuth Faculty Portal`;
      badges();
      paintIcons();
    });
  }
} catch (error) {
  console.error(error);
  const box = document.createElement('div');
  box.style.padding = '24px';
  box.innerHTML = `<h2>Could not load the faculty portal</h2><p></p>
    <button class="btn btn-primary" data-retry>Try again</button> <button class="btn" data-out>Sign out</button>`;
  box.querySelector('p').textContent = error.message;
  box.querySelector('[data-retry]').onclick = () => location.reload();
  box.querySelector('[data-out]').onclick = async () => { await sb?.auth.signOut({ scope: 'local' }); signIn(); };
  shell.hidden = true;
  document.body.append(box);
}
