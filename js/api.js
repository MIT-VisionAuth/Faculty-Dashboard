const cfg = window.VISIONAUTH_CONFIG;
// Demo mode never contacts Supabase.
export const sb = cfg.demoMode ? null : window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
export const check = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}${error.code ? ` (${error.code})` : ''}`);
  return data;
};
