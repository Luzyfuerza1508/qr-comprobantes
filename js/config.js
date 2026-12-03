// Reemplazá con las credenciales de tu proyecto (Supabase > Project Settings > API).
// La anon key es pública por diseño; la seguridad la dan las políticas RLS.
window.APP_CONFIG = {
  SUPABASE_URL: "https://zxwpvfoexmqafwtfdwwn.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_SP-NqNnBepexVp6EtWpwvw_4BSyjewa"
};

window.APP_UTILS = {
  client() {
    return window.supabase.createClient(APP_CONFIG.SUPABASE_URL, APP_CONFIG.SUPABASE_ANON_KEY);
  },
  isConfigured() {
    return !APP_CONFIG.SUPABASE_URL.includes("TU-PROYECTO") && !APP_CONFIG.SUPABASE_ANON_KEY.includes("TU_ANON");
  },
  formatMoney(n) {
    return "$ " + Number(n).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  },
  formatDate(iso) { // YYYY-MM-DD -> DD/MM/AAAA (sin problemas de zona horaria)
    const [y, m, d] = String(iso).slice(0, 10).split("-");
    return `${d}/${m}/${y}`;
  },
  escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
};
