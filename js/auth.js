import { confirmDialog, toast } from './ui.js';
import { sb } from './api.js';

export const signIn = () => location.replace(window.VISIONAUTH_CONFIG.loginUrl);
export async function logout() {
  if (!await confirmDialog('Log out?', 'You will need to sign in again.', 'Log out')) return;
  if (sb) {
    const { error } = await sb.auth.signOut({ scope: 'local' });
    if (error) return toast('Logout failed. Please retry.', 'error');
  }
  signIn();
}
