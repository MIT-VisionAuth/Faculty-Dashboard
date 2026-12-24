import { confirmDialog, paintIcons } from './ui.js';
import { prefs, $ } from './utils.js';

export async function logout() {
  if (await confirmDialog('Log out?', 'You will need to sign in again.', 'Log out')) location.assign(window.VISIONAUTH_CONFIG.loginUrl);
}
export const theme = () => prefs.get('theme', 'system');
const media = matchMedia('(prefers-color-scheme: dark)');
export function applyTheme(choice = theme()) {
  prefs.set('theme', choice);
  const dark = choice === 'dark' || (choice === 'system' && media.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const btn = $('#theme-btn');
  if (btn) {
    btn.innerHTML = `<i data-lucide="${dark ? 'sun' : 'moon'}" aria-hidden="true"></i>`;
    btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    paintIcons();
  }
  window.dispatchEvent(new Event('va:theme'));
}
media.addEventListener('change', () => theme() === 'system' && applyTheme('system'));
