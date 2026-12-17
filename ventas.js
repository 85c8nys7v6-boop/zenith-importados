// Pestaña "Vender más": resumen, textos para publicar y códigos QR. Se apoya en admin.js (mismos datos).
(function () {
  const base = location.origin + location.pathname.replace(/[^/]*$/, "");
  const insta = String(Z.INSTAGRAM || "").replace(/^.*instagram\.com\//i, "").replace(/[@\/\s]|\?.*$/g, "");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const _render = render;
  render = function () {
    if (tab === "pedidos") { _render(); $("#view").insertAdjacentHTML("afterbegin", '<button class="b p" data-a="goto-manual" style="margin:10px 0 0">+ Cargar pedido manual (ventas por fuera)</button>'); return; }
    if (tab !== "vender" && tab !== "manual") return _render();
    document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
    if (tab === "vender") { $("#view").innerHTML = viewVender(); drawQR(); } else { $("#view").innerHTML = viewManual(); addLine(); }
  };
  const off = () => Math.max(0, ...(promos || []).filter(x => x.active && (!x.starts_at || x.starts_at <= today) && (!x.ends_at || x.ends_at >= today)).map(x => x.discount || 0));
  const avail = p => (p.variants || []).filter(v => v.qty > 0);
  const postText = p => {
    const o = off(), price = Math.round(p.price * (100 - o) / 100), sizes = [...new Set(avail(p).map(v => v.size))].sort((a, b) => sizeSort({ size: a }, { size: b })), colors = [...new Set(avail(p).map(v => v.color))];
    return `🔥 ${p.name}\n${o ? `🏷️ ${o}% OFF: ~${money(p.price)}~ ${money(price)}` : money(price)}\n` + (sizes.length ? `Talles: ${sizes.join(", ")}\n` : "") + (colors.length ? `Colores: ${colors.join(", ")}\n` : "")
      + `\nComprá directo 👉 ${base}?p=${p.id}\nConsultas por WhatsApp${insta ? ` · Seguinos @${insta}` : ""}`;
  };
  function viewVender() {
    const d = new Date(), inMonth = o => { const c = new Date(o.created_at); return c.getFullYear() === d.getFullYear() && c.getMonth() === d.getMonth(); };
    const live = orders.filter(o => o.status !== "cancelado"), month = live.filter(inMonth), sum = a => a.reduce((s, o) => s + o.total, 0);
    const paid = month.filter(o => ["pagado", "preparando", "entregado"].includes(o.status)), pend = orders.filter(o => o.status === "pendiente_confirmacion"), toCollect = live.filter(o => ["confirmado", "pendiente_pago"].includes(o.status));
    const tally = {}; live.forEach(o => o.items.forEach(i => tally[i.name] = (tally[i.name] || 0) + i.qty));
    const top = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const low = products.flatMap(p => (p.variants || []).filter(v => v.qty > 0 && v.qty <= 2).map(v => `${p.name} · ${v.size} · ${v.color}: ${v.qty}`));
    const stat = (n, l) => `<div class="box" style="margin:6px 0"><div style="font-size:24px;font-weight:800">${n}</div><div class="sub">${l}</div></div>`;
    const sell = products.filter(p => p.active && !p.sold_out && avail(p).length);
    return `<div class="box"><strong>¿Para qué sirve esta pestaña?</strong><p class="sub">Te ayuda a vender más: ves cómo viene el negocio y tenés textos listos para publicar tus productos y un QR para imprimir. <b>Nada se envía solo.</b></p></div><h2 style="margin:6px 0">Resumen</h2><div class="two">${stat(money(sum(paid)), "Cobrado este mes")}${stat(paid.length ? money(Math.round(sum(paid) / paid.length)) : "—", "Compra promedio")}${stat(pend.length, "Pedidos por confirmar")}${stat(money(sum(toCollect)), "Confirmado, por cobrar")}</div>
    <div class="box"><strong>Lo más pedido</strong>${top.length ? `<ol>${top.map(([n, q]) => `<li>${esc(n)} — ${q} u.</li>`).join("")}</ol>` : '<p class="sub">Todavía no hay pedidos.</p>'}<p class="sub">Calculado con los últimos 200 pedidos, sin los cancelados.</p></div>
    <div class="box"><strong>Stock bajo (2 o menos)</strong>${low.length ? `<ul>${low.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : '<p class="sub">Nada por agotarse.</p>'}</div>
    <h2>Textos para publicar</h2><p class="sub">Tocá “Copiar texto” y pegalo en Instagram o en tus Estados de WhatsApp. El botón de WhatsApp solo abre WhatsApp con el texto ya escrito: vos elegís a qué contacto o grupo mandarlo y tocás enviar. No se manda a todos tus contactos.${off() ? ` Incluyen la promo vigente (${off()}% OFF).` : ""}</p>
    ${sell.map(p => `<div class="box" data-sell="${esc(p.id)}"><strong>${esc(p.name)}</strong><textarea rows="7">${esc(postText(p))}</textarea><div style="margin-top:8px"><button class="b p" data-a="copy-txt">Copiar texto</button> <button class="b" data-a="wa-txt">Elegir contacto en WhatsApp</button></div></div>`).join("") || "<p>No hay productos con stock para promocionar.</p>"}
    <h2>Código QR</h2><div class="box"><p class="sub">Descargalo e imprimilo para bolsas, etiquetas o el local: quien lo escanee entra directo.</p>
    <label>Llevar a<select id="qr-to"><option value="store">Tu tienda</option>${insta ? '<option value="ig">Tu Instagram</option>' : ""}</select></label>
    <canvas id="qr" style="width:220px;height:220px;display:block;margin:10px 0;border:1px solid var(--line)"></canvas>
    <button class="b p" data-a="dl-qr">Descargar QR</button> <button class="b" data-a="copy-link">Copiar link de la tienda</button></div>`;
  }
  const qrUrl = () => $("#qr-to") && $("#qr-to").value === "ig" ? `https://www.instagram.com/${encodeURIComponent(insta)}/` : base;
  function drawQR() {
    const c = $("#qr"); if (!c) return;
    if (typeof qrcode === "undefined") { c.replaceWith(Object.assign(document.createElement("p"), { textContent: "No se pudo cargar el generador de QR. Revisá tu conexión." })); return; }
    const q = qrcode(0, "M"); q.addData(qrUrl()); q.make();
    const n = q.getModuleCount(), s = 10, m = 4, x = c.getContext("2d"); c.width = c.height = (n + 2 * m) * s;
    x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#1b1b1c";
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + m) * s, (r + m) * s, s, s);
  }
  const copy = async t => { try { await navigator.clipboard.writeText(t); toast("Copiado."); } catch (e) { window.prompt("Copiá el texto:", t); } };

  // ---- Pedido manual (ventas cerradas por fuera de la tienda) ----
  const variantMap = () => { const m = {}; products.forEach(p => (p.variants || []).forEach(v => { m[v.id] = { ...v, pname: p.name, pprice: p.price }; })); return m; };
  function viewManual() {
    return `<h2 style="margin:6px 0">Cargar pedido hecho por fuera</h2><p class="sub">Para ventas que cerraste por Instagram, WhatsApp o en persona. Quedan guardadas en Pedidos y descuentan el stock según el estado que elijas.</p>
    <div class="box"><label>Nombre del cliente<input id="m-name" maxlength="80"></label><label>Teléfono (opcional)<input id="m-phone" type="tel" maxlength="30"></label>
    <label>Entrega<select id="m-del"><option>Retiro</option><option>Envío</option></select></label>
    <label>Estado del pedido<select id="m-st">${Object.entries(STATUS).filter(([k]) => k !== "cancelado").map(([k, l]) => `<option value="${k}" ${k === "pagado" ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    <strong>Productos</strong><div id="m-lines"></div><button class="b" data-a="m-add">+ Agregar producto</button>
    <label>Notas (opcional)<input id="m-notes" maxlength="300"></label><p><strong id="m-total">Total $0</strong></p><button class="b p" data-a="m-save">Guardar pedido</button></div>`;
  }
  function addLine() {
    const vs = Object.values(variantMap()).filter(v => v.qty > 0), box = $("#m-lines"); if (!box) return;
    if (!vs.length) { box.innerHTML = '<p class="sub">No hay stock cargado para vender.</p>'; return; }
    const d = document.createElement("div"); d.className = "m-line vr"; d.style.gridTemplateColumns = "1fr 70px 100px";
    d.innerHTML = `<label style="grid-column:1/4">Producto<select class="m-v">${vs.map(v => `<option value="${esc(v.id)}">${esc(v.pname)} · ${esc(v.size)} · ${esc(v.color)} (hay ${v.qty})</option>`).join("")}</select></label>
    <label>Cant.<input class="m-q" type="number" min="1" value="1"></label><label>Precio c/u<input class="m-p" type="number" min="0" value="${vs[0].pprice}"></label><button type="button" class="b d" data-a="m-rm" style="grid-column:1/4">Quitar</button>`;
    box.appendChild(d); calcTotal();
  }
  function lines() { const m = variantMap(); return [...document.querySelectorAll(".m-line")].map(l => ({ v: m[l.querySelector(".m-v").value], qty: parseInt(l.querySelector(".m-q").value, 10), price: parseInt(l.querySelector(".m-p").value, 10) })).filter(x => x.v); }
  function calcTotal() { const t = lines().reduce((s, x) => s + (x.qty > 0 && x.price >= 0 ? x.qty * x.price : 0), 0); if ($("#m-total")) $("#m-total").textContent = "Total " + money(t); }
  async function saveManual() {
    const name = $("#m-name").value.trim(), ls = lines();
    if (!name) return toast("Poné el nombre del cliente.", true);
    if (!ls.length || ls.some(x => !(x.qty >= 1) || !(x.price >= 0))) return toast("Revisá cantidades y precios.", true);
    const items = ls.map(x => ({ variant_id: x.v.id, name: x.v.pname, size: x.v.size, color: x.v.color, price: x.price, qty: x.qty })), total = items.reduce((s, i) => s + i.price * i.qty, 0);
    const code = "M-" + [...crypto.getRandomValues(new Uint8Array(3))].map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    const { data, error } = await sb.from("orders").insert({ code, customer_name: name, phone: $("#m-phone").value.trim(), address: "", delivery: $("#m-del").value, notes: $("#m-notes").value.trim(), items, total }).select("id").single();
    if (error) return toast(error.message, true);
    const st = $("#m-st").value; let msg = "Pedido guardado.", bad = false;
    if (st !== "pendiente_confirmacion") { const r = await sb.rpc("set_order_status", { p_id: data.id, p_status: st }); if (r.error) { msg = "Se guardó como pendiente, pero no se pudo cambiar el estado: " + r.error.message; bad = true; } }
    toast(msg, bad); await loadAll(); tab = "pedidos"; render();
  }
  $("#view").addEventListener("input", e => { if (e.target.matches(".m-q,.m-p")) calcTotal(); });
  $("#view").addEventListener("change", e => { if (e.target.matches(".m-v")) { const v = variantMap()[e.target.value], p = e.target.closest(".m-line").querySelector(".m-p"); if (v) p.value = v.pprice; calcTotal(); } });
  $("#view").addEventListener("click", e => { const a = e.target.dataset.a; if (a === "goto-manual") { tab = "manual"; render(); } else if (a === "m-add") addLine(); else if (a === "m-rm") { e.target.closest(".m-line").remove(); calcTotal(); } else if (a === "m-save") saveManual(); });
  document.querySelector("#nav").insertAdjacentHTML("beforeend", '<button data-t="vender">Vender más</button>');
  document.querySelector('#nav [data-t="pedidos"]').insertAdjacentHTML("afterend", '<button data-t="manual">Pedido manual</button>');
  $("#view").addEventListener("change", e => { if (e.target.id === "qr-to") drawQR(); });
  $("#view").addEventListener("click", e => {
    const a = e.target.dataset.a, box = e.target.closest("[data-sell]"), txt = box && box.querySelector("textarea");
    if (a === "copy-txt") copy(txt.value);
    else if (a === "wa-txt") window.open("https://wa.me/?text=" + encodeURIComponent(txt.value), "_blank", "noopener");
    else if (a === "copy-link") copy(base);
    else if (a === "dl-qr") $("#qr").toBlob(b => { const l = document.createElement("a"); l.href = URL.createObjectURL(b); l.download = "zenith-qr.png"; l.click(); });
  });
})();
