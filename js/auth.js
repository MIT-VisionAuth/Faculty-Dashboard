import { confirmDialog, toast } from './ui.js';
import { sb } from './api.js';
import { prefs } from './utils.js';

export const signIn = () => location.replace(window.VISIONAUTH_CONFIG.loginUrl);
export async function logout() {
  if (!await confirmDialog('Log out?', 'You will need to sign in again.', 'Log out')) return;
  if (sb) {
    const { error } = await sb.auth.signOut({ scope: 'local' });
    if (error) return toast('Logout failed. Please retry.', 'error');
  }
  signIn();
}
export const theme = () => prefs.get('theme', 'system');
const media = matchMedia('(prefers-color-scheme: dark)');
export function applyTheme(choice = theme()) {
  prefs.set('theme', choice);
  const dark = choice === 'dark' || (choice === 'system' && media.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  window.dispatchEvent(new Event('va:theme'));
}
media.addEventListener('change', () => theme() === 'system' && applyTheme('system'));
