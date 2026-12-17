// Pestañas del panel: Ganancias, Clientes y Copia de seguridad. Usa los datos que carga admin.js.
(function () {
  const PAID = ["pagado", "preparando", "entregado"];
  const TABS = { ganancias: "Ganancias", clientes: "Clientes", copia: "Copia de seguridad" };
  let costs = {}, missing = false, all = [];

  // Trae todos los pedidos (el panel normal solo carga los últimos 200).
  async function allRows(table) {
    let out = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from(table).select("*").order("created_at", { ascending: false }).range(from, from + 999);
      if (error) throw error;
      out = out.concat(data); if (data.length < 1000) return out;
    }
  }
  const productOf = i => products.find(p => (p.variants || []).some(v => v.id === i.variant_id)) || products.find(p => p.name === i.name);
  const stat = (n, l) => `<div class="box" style="margin:6px 0"><div style="font-size:24px;font-weight:800">${n}</div><div class="sub">${l}</div></div>`;

  function viewGanancias() {
    if (missing) return '<div class="box">Falta preparar la base: corré <b>costos.sql</b> en Supabase y recargá.</div>';
    const now = new Date(), total = { sold: 0, gain: 0, month: 0, skipped: 0 };
    all.filter(o => PAID.includes(o.status)).forEach(o => o.items.forEach(i => {
      const p = productOf(i), c = p && costs[p.id];
      if (c === undefined) { total.skipped += i.qty; return; }
      const g = (i.price - c) * i.qty, d = new Date(o.created_at);
      total.sold += i.price * i.qty; total.gain += g;
      if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) total.month += g;
    }));
    return `<p class="sub">Cuenta los pedidos pagados, en preparación o entregados. Usa el costo cargado hoy; no incluye envíos, comisiones ni otros gastos.</p>
    <div class="two">${stat(money(total.month), "Ganancia este mes")}${stat(money(total.gain), "Ganancia total")}</div>
    ${stat(money(total.sold), "Vendido (solo prendas con costo cargado)")}
    ${total.skipped ? `<p class="sub">Quedan afuera ${total.skipped} unidades vendidas sin costo cargado.</p>` : ""}
    <div class="box"><strong>Cuánto te costó cada prenda</strong>${products.map(p => `<label>${esc(p.name)} <span class="sub">(se vende a ${money(p.price)})</span><input class="g-cost" data-id="${esc(p.id)}" type="number" min="0" inputmode="numeric" value="${costs[p.id] ?? ""}" placeholder="Costo por unidad"></label>`).join("")}
    <button class="b p" data-a="save-costs">Guardar costos</button></div>`;
  }

  function clients() {
    const map = new Map();
    all.filter(o => o.status !== "cancelado").forEach(o => {
      const digits = String(o.phone || "").replace(/\D/g, ""), key = digits.slice(-8) || String(o.customer_name || "").trim().toLowerCase();
      const c = map.get(key) || { name: o.customer_name, digits, orders: 0, total: 0, sizes: new Set(), last: o.created_at };
      c.orders++; if (PAID.includes(o.status)) c.total += o.total;
      o.items.forEach(i => c.sizes.add(i.size)); map.set(key, c);
    });
    return [...map.values()];
  }
  // Arma el número para WhatsApp (Argentina). Si no está claro, no muestra el botón.
  const waNumber = d => { d = d.replace(/^0/, ""); return d.length === 10 ? "549" + d : d.startsWith("54") && d.length >= 12 ? d : ""; };
  const viewClientes = () => {
    const list = clients();
    return `<p class="sub">Armada con tus pedidos, sin los cancelados. “Pagado” suma solo pedidos pagados, en preparación o entregados.</p><input id="c-search" placeholder="Buscar por nombre o talle">
    ${list.map(c => { const sizes = [...c.sizes].join(", "), n = waNumber(c.digits);
      return `<div class="box cli" data-q="${esc((c.name + " " + [...c.sizes].map(s => "talle " + s).join(" ")).toLowerCase())}"><strong>${esc(c.name)}</strong><br>${c.orders} pedido(s) · Pagado ${money(c.total)}<br><span class="sub">Talles: ${esc(sizes)} · Último: ${new Date(c.last).toLocaleDateString("es-AR")}</span>
      ${n ? `<br><a class="b" style="display:inline-block;margin-top:8px;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/${n}?text=${encodeURIComponent("Hola " + c.name + ", te escribimos de Zenith. ")}">Escribir por WhatsApp</a>` : ""}</div>`; }).join("") || "<p>Todavía no hay clientes.</p>"}`;
  };

  const viewCopia = () => `<div class="box"><strong>Descargá una copia de tus datos</strong><p class="sub">Guardala en un lugar privado: incluye nombres, teléfonos y direcciones de clientes. No la subas a GitHub. Las fotos no se incluyen, solo sus direcciones.</p>
    <button class="b p" data-a="dl-all">Copia completa</button> <button class="b" data-a="dl-csv">Pedidos para Excel</button></div>`;

  function download(name, text, type) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const today = () => new Date().toLocaleDateString("en-CA");
  // El apóstrofo evita que Excel ejecute como fórmula un texto escrito por un cliente.
  const cell = v => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  async function backup(csv) {
    try {
      const rows = await allRows("orders");
      if (csv) {
        const head = ["Pedido", "Fecha", "Cliente", "Teléfono", "Entrega", "Dirección", "Estado", "Productos", "Total", "Notas"];
        const lines = rows.map(o => [o.code, new Date(o.created_at).toLocaleString("es-AR"), o.customer_name, o.phone, o.delivery, o.address, STATUS[o.status] || o.status, o.items.map(i => `${i.qty} x ${i.name} (${i.size}, ${i.color})`).join(" | "), o.total, o.notes].map(cell).join(";"));
        return download(`zenith-pedidos-${today()}.csv`, "\ufeff" + [head.map(cell).join(";"), ...lines].join("\r\n"), "text/csv");
      }
      const data = { fecha: new Date().toISOString(), productos: products, pedidos: rows };
      for (const t of ["promos", "reviews", "drops", "product_costs"]) { const r = await sb.from(t).select("*"); if (!r.error) data[t] = r.data; }
      download(`zenith-copia-${today()}.json`, JSON.stringify(data, null, 2), "application/json");
    } catch (e) { toast("No se pudo hacer la copia: " + (e.message || e), true); }
  }

  async function show(t) {
    const view = $("#view"); view.innerHTML = "<p>Cargando…</p>";
    try {
      if (t !== "copia") all = await allRows("orders");
      if (t === "ganancias") { const r = await sb.from("product_costs").select("*"); missing = !!r.error; costs = Object.fromEntries((r.data || []).map(x => [x.product_id, x.cost])); }
    } catch (e) { view.innerHTML = "<p>No se pudieron cargar los datos. Recargá la página.</p>"; return; }
    if (tab === t) view.innerHTML = t === "ganancias" ? viewGanancias() : t === "clientes" ? viewClientes() : viewCopia();
  }
  const previous = render;
  render = function () {
    if (!TABS[tab]) return previous();
    document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
    show(tab);
  };
  $("#nav").insertAdjacentHTML("beforeend", Object.entries(TABS).map(([k, l]) => `<button data-t="${k}">${l}</button>`).join(""));
  $("#view").addEventListener("input", e => { if (e.target.id !== "c-search") return; const t = e.target.value.toLowerCase(); document.querySelectorAll(".cli").forEach(c => c.hidden = !c.dataset.q.includes(t)); });
  $("#view").addEventListener("click", async e => {
    const a = e.target.dataset.a;
    if (a === "dl-all") return backup(false);
    if (a === "dl-csv") return backup(true);
    if (a !== "save-costs") return;
    for (const i of document.querySelectorAll(".g-cost")) {
      const cost = parseInt(i.value, 10);
      if (i.value !== "" && !(cost >= 0)) return toast("Revisá los costos.", true);
      const r = i.value === "" ? await sb.from("product_costs").delete().eq("product_id", i.dataset.id) : await sb.from("product_costs").upsert({ product_id: i.dataset.id, cost }, { onConflict: "product_id" });
      if (r.error) return toast(r.error.message, true);
    }
    toast("Costos guardados."); show("ganancias");
  });
})();
