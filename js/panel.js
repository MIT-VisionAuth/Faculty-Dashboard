/* The attendance portal (camera) shown between the lecture banner and the timetable. */
import { sb } from './api.js';
import { ME } from './data.js';

const portal = new URL(window.VISIONAUTH_CONFIG.attendancePortalUrl, location.href);
let frame = null, lecture = null;

export function closePanel(box) { box.replaceChildren(); frame = null; }

export function openPanel(box, params) {
  lecture = { ...params, deptName: ME.department };
  const url = new URL(portal); url.searchParams.set('embed', '1');
  box.innerHTML = `<section class="take-panel" aria-label="Take attendance">
    <header><div><h2>Take attendance</h2><p class="muted small" data-lecture></p></div><button type="button" class="btn btn-small" data-close>Close camera</button></header>
    <iframe class="take-frame" title="Attendance camera" allow="camera; local-network-access; loopback-network"></iframe></section>`;
  frame = box.querySelector('iframe');
  box.querySelector('[data-lecture]').textContent = [params.name, params.year, params.division && `Division ${params.division}`,
    params.batch && `Batch ${params.batch}`, params.date, params.start].filter(Boolean).join(' · ');
  frame.src = url;
  box.querySelector('[data-close]').onclick = () => closePanel(box);
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

window.addEventListener('message', async e => {
  if (!frame || e.source !== frame.contentWindow || e.origin !== portal.origin) return;
  if (e.data?.type === 'va:ready') {
    const token = sb ? (await sb.auth.getSession()).data.session?.access_token : null;
    frame.contentWindow.postMessage({ type: 'va:launch', token, lecture }, portal.origin);
  }
  if (e.data?.type === 'va:height') { // the camera window grows to fit, so it never scrolls by itself
    frame.style.minHeight = '0'; frame.style.height = `${e.data.height}px`;
  }
  if (e.data?.type === 'va:saved') window.dispatchEvent(new Event('va:saved'));
});
