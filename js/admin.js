(function () {
  const U = APP_UTILS;
  const $ = id => document.getElementById(id);
  const show = (id, v = true) => $(id).classList.toggle("hidden", !v);

  if (!U.isConfigured()) {
    document.body.innerHTML = '<p class="p-6">Configurá <code>js/config.js</code> con tus credenciales de Supabase (ver README).</p>';
    return;
  }
  const sb = U.client();
  let items = [];
  let editing = null;     // registro en edición o null
  let currentQR = null;   // { short_code, numero_comprobante }

  // ---------- util ----------
  function toast(msg) {
    const t = $("toast"); t.textContent = msg; show("toast");
    clearTimeout(toast._t); toast._t = setTimeout(() => show("toast", false), 2500);
  }
  const baseUrl = () => ($("base-url").value.trim() || location.origin).replace(/\/+$/, "");
  const linkFor = code => `${baseUrl()}/?id=${encodeURIComponent(code)}`;
  const pad = (v, n) => String(v).replace(/\D/g, "").padStart(n, "0");

  function genCode(len = 8) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin caracteres ambiguos
    const arr = new Uint32Array(len); crypto.getRandomValues(arr);
    return Array.from(arr, n => chars[n % chars.length]).join("");
  }
  function parseDate(s) { // DD/MM/AAAA -> YYYY-MM-DD o null
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s.trim());
    if (!m) return null;
    const [, d, mo, y] = m;
    const dt = new Date(+y, +mo - 1, +d);
    if (dt.getFullYear() != y || dt.getMonth() != mo - 1 || dt.getDate() != d) return null;
    return `${y}-${mo}-${d}`;
  }

  // ---------- auth ----------
  async function render() {
    const { data: { session } } = await sb.auth.getSession();
    show("login-view", !session);
    show("app-view", !!session);
    if (session) {
      $("user-email").textContent = session.user.email;
      if (!$("base-url").value) $("base-url").value = localStorage.getItem("baseUrl") || location.origin;
      load();
    } else { items = []; $("list").innerHTML = ""; }
  }
  sb.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") render(); });

  $("login-form").addEventListener("submit", async e => {
    e.preventDefault(); show("login-error", false);
    const { error } = await sb.auth.signInWithPassword({ email: $("login-email").value, password: $("login-pass").value });
    if (error) { $("login-error").textContent = "Credenciales inválidas."; show("login-error"); return; }
    $("login-pass").value = ""; render();
  });
  $("logout-btn").onclick = async () => { await sb.auth.signOut(); render(); };
  $("base-url").addEventListener("change", () => localStorage.setItem("baseUrl", $("base-url").value.trim()));

  // ---------- listado ----------
  async function load() {
    $("list-status").textContent = "Cargando…";
    const { data, error } = await sb.from("comprobantes").select("*").order("created_at", { ascending: false });
    if (error) { $("list-status").textContent = "Error: " + error.message; return; }
    items = data; renderList();
  }
  function renderList() {
    const q = $("search").value.trim().toLowerCase();
    const digits = q.replace(/\D/g, "");
    const list = items.filter(c => !q || [c.cuit, c.numero_ca, c.numero_comprobante, c.documento_receptor]
      .some(v => String(v).toLowerCase().includes(q) || (digits && String(v).replace(/\D/g, "").includes(digits))));
    $("list-status").textContent = `${list.length} comprobante(s)`;
    const e = U.escapeHtml;
    const btns = c => `
      <button data-act="qr" data-id="${c.id}" class="px-2 py-1 border rounded text-sm">QR</button>
      <button data-act="edit" data-id="${c.id}" class="px-2 py-1 border rounded text-sm">Editar</button>
      <button data-act="del" data-id="${c.id}" class="px-2 py-1 border border-red-300 text-red-700 rounded text-sm">Eliminar</button>`;
    $("list").innerHTML = `
      <div class="hidden md:block bg-white border border-slate-200 rounded-lg overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead class="bg-slate-50 text-slate-600"><tr>
            <th class="p-3">Código</th><th class="p-3">CUIT</th><th class="p-3">CA</th><th class="p-3">Fecha</th>
            <th class="p-3">Tipo</th><th class="p-3">Comprobante</th><th class="p-3 text-right">Importe</th><th class="p-3">Receptor</th><th class="p-3"></th>
          </tr></thead>
          <tbody class="divide-y">${list.map(c => `<tr>
            <td class="p-3 font-mono">${e(c.short_code)}</td><td class="p-3">${e(c.cuit)}</td><td class="p-3">${e(c.numero_ca)}</td>
            <td class="p-3">${U.formatDate(c.fecha_emision)}</td><td class="p-3">${e(c.tipo_comprobante)}</td>
            <td class="p-3 whitespace-nowrap">${e(c.numero_comprobante)}</td>
            <td class="p-3 text-right whitespace-nowrap">${U.formatMoney(c.importe)}</td><td class="p-3">${e(c.documento_receptor)}</td>
            <td class="p-3 whitespace-nowrap space-x-1">${btns(c)}</td></tr>`).join("")}</tbody>
        </table>
      </div>
      <div class="md:hidden space-y-3">${list.map(c => `
        <div class="bg-white border border-slate-200 rounded-lg p-4 text-sm space-y-1">
          <div class="flex justify-between"><b>${e(c.tipo_comprobante)} ${e(c.numero_comprobante)}</b><span class="font-mono text-slate-500">${e(c.short_code)}</span></div>
          <div>CUIT: ${e(c.cuit)} · CA: ${e(c.numero_ca)}</div>
          <div>${U.formatDate(c.fecha_emision)} · <b>${U.formatMoney(c.importe)}</b></div>
          <div>Receptor: ${e(c.documento_receptor)}</div>
          <div class="pt-2 space-x-1">${btns(c)}</div>
        </div>`).join("")}</div>`;
  }
  $("search").addEventListener("input", renderList);
  $("list").addEventListener("click", async ev => {
    const b = ev.target.closest("button[data-act]"); if (!b) return;
    const c = items.find(x => x.id === b.dataset.id); if (!c) return;
    if (b.dataset.act === "qr") openQR(c);
    if (b.dataset.act === "edit") openForm(c);
    if (b.dataset.act === "del") {
      if (!confirm(`¿Eliminar el comprobante ${c.numero_comprobante}? Su QR dejará de funcionar.`)) return;
      const { error } = await sb.from("comprobantes").delete().eq("id", c.id);
      if (error) return toast("Error: " + error.message);
      toast("Eliminado"); load();
    }
  });

  // ---------- formulario ----------
  const TIPOS = ["Factura A", "Factura B", "Factura C", "Recibo", "Nota de Crédito", "Nota de Débito"];
  $("f-tipo").addEventListener("change", () => show("f-tipo-otro", $("f-tipo").value === "__otro"));
  $("f-fecha").addEventListener("input", e => {
    let d = e.target.value.replace(/\D/g, "").slice(0, 8);
    if (d.length > 4) d = d.slice(0, 2) + "/" + d.slice(2, 4) + "/" + d.slice(4);
    else if (d.length > 2) d = d.slice(0, 2) + "/" + d.slice(2);
    e.target.value = d;
  });
  ["f-pv", "f-nro"].forEach(id => $(id).addEventListener("blur", e => {
    if (e.target.value) e.target.value = pad(e.target.value, id === "f-pv" ? 5 : 8);
  }));

  function openForm(c) {
    editing = c || null; show("form-error", false);
    $("form-title").textContent = c ? "Editar comprobante" : "Nuevo comprobante";
    $("comp-form").reset();
    show("f-tipo-otro", false);
    if (c) {
      $("f-cuit").value = c.cuit; $("f-ca").value = c.numero_ca; $("f-fecha").value = U.formatDate(c.fecha_emision);
      if (TIPOS.includes(c.tipo_comprobante)) $("f-tipo").value = c.tipo_comprobante;
      else { $("f-tipo").value = "__otro"; $("f-tipo-otro").value = c.tipo_comprobante; show("f-tipo-otro"); }
      const [pv, nro] = c.numero_comprobante.split("-").map(s => s.trim());
      $("f-pv").value = pv; $("f-nro").value = nro;
      $("f-importe").value = c.importe; $("f-doc").value = c.documento_receptor;
    }
    show("form-modal");
  }
  $("new-btn").onclick = () => openForm(null);
  $("form-cancel").onclick = () => show("form-modal", false);

  $("comp-form").addEventListener("submit", async e => {
    e.preventDefault();
    const err = m => { $("form-error").textContent = m; show("form-error"); };
    const fecha = parseDate($("f-fecha").value);
    if (!fecha) return err("Fecha inválida. Usá el formato DD/MM/AAAA.");
    const tipo = $("f-tipo").value === "__otro" ? $("f-tipo-otro").value.trim() : $("f-tipo").value;
    if (!tipo) return err("Indicá el tipo de comprobante.");
    const pv = pad($("f-pv").value, 5), nro = pad($("f-nro").value, 8);
    const importe = parseFloat($("f-importe").value);
    if (isNaN(importe) || importe < 0) return err("Importe inválido.");

    const row = {
      cuit: $("f-cuit").value.trim(), numero_ca: $("f-ca").value.trim(), fecha_emision: fecha,
      tipo_comprobante: tipo, numero_comprobante: `${pv} - ${nro}`, importe,
      documento_receptor: $("f-doc").value.trim()
    };
    $("form-save").disabled = true;
    try {
      if (editing) {
        const { data, error } = await sb.from("comprobantes").update(row).eq("id", editing.id).select().single();
        if (error) throw error;
        show("form-modal", false); toast("Guardado. El QR no cambió."); await load(); openQR(data);
      } else {
        let data, error;
        for (let i = 0; i < 5; i++) { // reintenta si el código colisiona
          ({ data, error } = await sb.from("comprobantes").insert({ ...row, short_code: genCode() }).select().single());
          if (!error || error.code !== "23505") break;
        }
        if (error) throw error;
        show("form-modal", false); await load(); openQR(data);
      }
    } catch (ex) { err("Error: " + ex.message); }
    $("form-save").disabled = false;
  });

  // ---------- QR ----------
  async function openQR(c) {
    currentQR = c;
    const url = linkFor(c.short_code);
    $("qr-label").textContent = `${c.tipo_comprobante} ${c.numero_comprobante} · ${c.short_code}`;
    $("qr-link").value = url; $("qr-open").href = url;
    await QRCode.toCanvas($("qr-canvas"), url, { width: 280, margin: 2, errorCorrectionLevel: "M" });
    show("qr-modal");
  }
  $("qr-close").onclick = () => show("qr-modal", false);
  $("qr-copy").onclick = async () => {
    try { await navigator.clipboard.writeText($("qr-link").value); }
    catch { $("qr-link").select(); document.execCommand("copy"); }
    toast("Enlace copiado");
  };
  $("qr-download").onclick = async () => {
    const dataUrl = await QRCode.toDataURL(linkFor(currentQR.short_code), {
      width: 600, margin: 4, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" }
    });
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `QR_${currentQR.numero_comprobante.replace(/\s/g, "")}.png`; // QR_00001-00000123.png
    a.click();
  };

  render();
})();
