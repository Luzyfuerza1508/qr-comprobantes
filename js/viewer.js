(async function () {
  const U = APP_UTILS;
  const $ = id => document.getElementById(id);

  function show(which) {
    $("loading").classList.add("hidden");
    if (which === "notfound") $("notfound").classList.remove("hidden");
    if (which === "card") { $("card").classList.remove("hidden"); $("actions").classList.remove("hidden"); }
  }

  const code = (new URLSearchParams(location.search).get("id") || "").trim();
  if (!code || !U.isConfigured()) return show("notfound");

  try {
    const { data, error } = await U.client().rpc("get_comprobante_by_code", { p_code: code });
    if (error) throw error;
    const c = Array.isArray(data) ? data[0] : data;
    if (!c) return show("notfound");

    document.title = `Comprobante ${c.numero_comprobante}`;
    $("f-tipo").textContent = c.tipo_comprobante;

    const rows = [
      ["CUIT", c.cuit],
      ["Número de CA", c.numero_ca],
      ["Fecha de emisión", U.formatDate(c.fecha_emision)],
      ["Tipo de comprobante", c.tipo_comprobante],
      ["Punto de venta - Nº de comprobante", c.numero_comprobante],
      ["Importe", U.formatMoney(c.importe)],
      ["Documento receptor", c.documento_receptor]
    ];
    $("fields").innerHTML = rows.map(([k, v], i) => `
      <div class="px-5 py-3 ${i === 5 ? "bg-slate-50" : ""}">
        <dt class="text-xs uppercase tracking-wide text-slate-500">${i + 1}. ${k}</dt>
        <dd class="${i === 5 ? "text-2xl font-bold" : "text-lg font-semibold"} break-words">${U.escapeHtml(v)}</dd>
      </div>`).join("");
    show("card");
  } catch (e) {
    console.error(e);
    show("notfound");
  }
})();
