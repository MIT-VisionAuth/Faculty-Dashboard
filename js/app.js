/* Application shell: sidebar, top bar, menus. Same behaviour as the student portal. */
import { html, $, $$, prefs, initials } from './utils.js';
import { paintIcons, set, icon } from './ui.js';
import { startRouter, refresh, hasUnsaved } from './router.js';
import { logout, signIn } from './auth.js';
import { db, ME, init, pending, demo } from './data.js';
import { sb } from './api.js';
import { takePage } from './take.js';
import { homePage } from './home.js';
import { registerPage, studentsPage } from './register.js';
import { requestsPage, noticesPage } from './manage.js';
import { profilePage, settingsPage } from './settings.js';

const NAV = [['home', 'Home', 'house'], ['attendance', 'Attendance', 'table'], ['students', 'Students', 'users'],
  ['requests', 'Student Requests', 'inbox'], ['notices', 'Announcements', 'megaphone']];
const PAGES = { home: homePage, take: takePage, attendance: registerPage, students: studentsPage, requests: requestsPage, notices: noticesPage, profile: profilePage, settings: settingsPage };
const TITLES = { ...Object.fromEntries(NAV), profile: 'My Profile', settings: 'Settings' };
const ROUTES = Object.fromEntries(Object.entries(PAGES).map(([id, render]) => [id, { title: TITLES[id], render }]));

const shell = $('#shell');
const sidebar = $('#sidebar');
const mobile = matchMedia('(max-width: 900px)');

set($('#nav'), html`${NAV.map(([id, label, ic]) => html`<li><a href="#/${id}" data-nav="${id}" data-tooltip="${label}">${icon(ic)}<span class="label">${label}</span>${id === 'requests' ? html`<span class="count" data-unread hidden></span>` : ''}</a></li>`)}`);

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

/* Reload data every 2 minutes, without interrupting typing, editing or an open panel. */
setInterval(async () => {
  if (shell.hidden || document.hidden || document.querySelector('.take-frame') || hasUnsaved() || document.querySelector('dialog[open]')
    || document.activeElement?.matches('input, textarea, select') || [...document.querySelectorAll('#main input:not([type=search]), #main textarea')].some(f => f.value)) return;
  try { if (!demo) await init(); const y = scrollY; await refresh(); scrollTo(0, y); badges(); }
  catch (error) { console.warn('Auto refresh failed:', error.message); }
}, 120000);
$('#skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });
function badges() {
  const n = pending().requests.length;
  $$('[data-unread]').forEach(el => { el.textContent = n; el.hidden = !n; });
}
window.addEventListener('va:changed', badges);
window.addEventListener('offline', () => { $('#offline').hidden = false; });
window.addEventListener('online', () => { $('#offline').hidden = true; });
$('#institution').textContent = window.VISIONAUTH_CONFIG.institution;

/* Nothing is shown until the visitor is signed in with the faculty role. */
async function allowed() {
  if (demo) return true;
  const { data } = await sb.auth.getUser();
  if (!data.user) return signIn();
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
    $('#me-name').textContent = ME.name; $('#me-dept').textContent = ME.department;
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
