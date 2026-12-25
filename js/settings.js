/* Profile, preferences and activity log. */
import { html, $ } from './utils.js';
import { set, icon, pageHead, empty, toast, confirmDialog } from './ui.js';
import { fmtStamp } from './calendar.js';
import { db, ME, SUBJECTS, save, reset, log, demo } from './data.js';
import { applyTheme, theme } from './auth.js';

export function profilePage({ el }) {
  set(el, html`${pageHead('My profile', 'Faculty details')}
    <section class="card"><dl class="details">${[['Name', ME.name], ['Designation', ME.designation], ['Department', ME.department], ['Email', ME.email], ['Institution', window.VISIONAUTH_CONFIG.institution]].map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl></section>
    <section class="card"><header class="card-head"><h2>Subjects taught</h2></header><ul class="list">${SUBJECTS.map(s => html`<li><div><strong>${s.name}</strong><span class="muted small">${s.code}</span></div><span class="muted">${s.type}</span></li>`)}</ul></section>`);
}

export function settingsPage({ el }) {
  function draw() {
    const p = db.policy;
    set(el, html`${pageHead('Settings', 'Preferences, rules and activity')}
      <div class="grid cols-2">
        <section class="card"><header class="card-head"><h2>Appearance</h2></header><fieldset class="radios"><legend class="sr-only">Theme</legend>${[['light', 'Light mode', 'sun'], ['dark', 'Dark mode', 'moon'], ['system', 'System default', 'monitor']].map(([v, l, i]) => html`<label><input type="radio" name="theme" value="${v}" ${theme() === v ? 'checked' : ''}>${icon(i)}${l}</label>`)}</fieldset></section>
        <section class="card"><header class="card-head"><h2>Attendance rules</h2></header>
          <div class="form-grid"><div class="field"><label for="threshold">Minimum attendance %</label><input type="number" id="threshold" min="0" max="100" value="${p.threshold}"></div>
          <div class="field"><label for="leavePolicy">Approved leave</label><select id="leavePolicy">${[['exclude', 'Not counted'], ['present', 'Counts as present'], ['absent', 'Counts as absent']].map(([v, l]) => html`<option value="${v}" ${v === p.leavePolicy ? 'selected' : ''}>${l}</option>`)}</select></div></div>
          <p class="small muted">Applies to this view only. The institution sets the official rule.</p></section>
        <section class="card"><header class="card-head"><h2>Privacy</h2></header><p class="muted">Use student records only for academic duties. Face data is biometric: do not copy or share it. There is no liveness check yet, so verify recognition results before finalising.</p></section>
        ${demo ? html`<section class="card"><header class="card-head"><h2>Demo data</h2></header><p class="muted">Discard your changes and restore the sample class.</p><div class="actions"><button class="btn" data-reset>${icon('rotate-ccw')}Reset demo</button></div></section>` : ''}
      </div>
      <section class="card"><header class="card-head"><h2>Activity log</h2></header>${db.audit.length ? html`<ul class="list">${db.audit.slice(0, 20).map(a => html`<li><span>${a.text}</span><span class="muted small">${fmtStamp(a.at)}</span></li>`)}</ul>` : empty('history', 'No activity yet', 'Your changes are listed here.')}</section>`);
  }
  el.addEventListener('change', e => {
    const { id, value } = e.target;
    if (e.target.name === 'theme') return applyTheme(value);
    else if (id === 'leavePolicy') { db.policy.leavePolicy = value; log('Leave rule changed'); }
    else if (id === 'threshold') {
      const n = Number(value);
      if (value === '' || n < 0 || n > 100) { toast('Enter a value from 0 to 100.', 'error'); return draw(); }
      db.policy.threshold = n; log(`Minimum attendance set to ${n}%`);
    }
    save(); draw();
  });
  el.addEventListener('click', async e => {
    if (!e.target.closest('[data-reset]') || !await confirmDialog('Reset demo data?', 'All your saved changes will be removed.', 'Reset')) return;
    reset(); window.dispatchEvent(new Event('va:changed')); draw(); toast('Demo data restored.');
  });
  draw();
}
