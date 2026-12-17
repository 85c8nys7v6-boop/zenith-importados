// Pestaña "Vender más": resumen, textos para publicar y códigos QR. Se apoya en admin.js (mismos datos).
(function () {
  const base = location.origin + location.pathname.replace(/[^/]*$/, "");
  const insta = String(Z.INSTAGRAM || "").replace(/^.*instagram\.com\//i, "").replace(/[@\/\s]|\?.*$/g, "");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const _render = render;
  render = function () {
    if (tab === "pedidos") { _render(); $("#view").insertAdjacentHTML("afterbegin", '<button class="b p" data-a="goto-manual" style="margin:10px 0 0">+ Cargar pedido manual (ventas por fuera)</button>'); return; }
    if (tab === "drops") { document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.t === tab)); $("#view").innerHTML = "<p>Cargando…</p>"; loadDrops().then(() => { if (tab === "drops") $("#view").innerHTML = viewDrops(); }); return; }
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

  // ---- Lanzamientos (drops) ----
  let drops = [], dropsMissing = false;
  const MODES = { sombreada: "Sombreada: se intuye la prenda", borrosa: "Muy borrosa", oscura: "Casi negra: solo una sombra" };
  const toLocal = iso => { if (!iso) return ""; const d = new Date(iso), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
  async function loadDrops() { const r = await sb.from("drops").select("*").order("launch_at", { ascending: true }); dropsMissing = !!r.error; drops = r.data || []; }
  document.head.insertAdjacentHTML("beforeend", "<style>.dprev{width:140px;height:175px;overflow:hidden;background:#222;margin:8px 0}.dprev img{width:100%;height:100%;object-fit:cover;display:block}.dprev.sombreada img{filter:brightness(.3) blur(6px) saturate(.6);transform:scale(1.1)}.dprev.borrosa img{filter:blur(20px) brightness(.85);transform:scale(1.15)}.dprev.oscura img{filter:brightness(.07) contrast(1.4);transform:scale(1.05)}</style>");
  const dropState = x => !x.active ? "Apagado" : new Date(x.launch_at) > new Date() ? "Programado" : "Ya salió";
  const dropCard = x => `<div class="box" data-drop="${esc(x.id)}">${x.id ? `<span class="tag">${dropState(x)}</span> <strong>${esc(x.title)}</strong>` : "<strong>Nuevo lanzamiento</strong>"}
    <label>Nombre del lanzamiento<input class="d-title" maxlength="80" value="${esc(x.title)}" placeholder="Ej: Drop Verano 2027"></label>
    <label>Texto corto (opcional)<input class="d-body" maxlength="160" value="${esc(x.body)}" placeholder="Ej: Remeras oversize, edición limitada"></label>
    <label>Fecha y hora de salida<input class="d-at" type="datetime-local" value="${toLocal(x.launch_at)}"></label>
    <label>Cómo se ve la foto antes de salir<select class="d-mode">${Object.entries(MODES).map(([k, l]) => `<option value="${k}" ${k === (x.mode || "sombreada") ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    <div class="dprev ${esc(x.mode || "sombreada")}">${x.image_url ? `<img src="${esc(imgSrc(x.image_url))}" alt="">` : ""}</div>
    <input class="d-file" type="file" accept="image/*"><input class="d-img" type="hidden" value="${esc(x.image_url)}">
    <label>Cuando salga, el botón lleva a (opcional)<select class="d-prod"><option value="">Al catálogo</option>${products.map(p => `<option value="${esc(p.id)}" ${p.id === x.product_id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
    <label><input class="d-active" type="checkbox" ${x.active !== false ? "checked" : ""}> Mostrar en la tienda</label>
    <div><button class="b p" data-a="save-drop">${x.id ? "Guardar" : "Crear lanzamiento"}</button> ${x.id ? '<button class="b d" data-a="del-drop">Eliminar</button>' : ""}</div></div>`;
  const viewDrops = () => dropsMissing ? '<div class="box">Falta preparar la base: corré <b>lanzamientos.sql</b> en Supabase y recargá.</div>'
    : `<p class="sub">Programá un lanzamiento: en la tienda aparece con cuenta regresiva y la foto oculta. A la hora elegida se revela sola y aparece “¡Ya salió!”. Queda visible 3 días después. La foto oculta es un efecto visual: si querés un secreto total, subí una foto ya borrosa.</p>${dropCard({})}${drops.map(dropCard).join("")}`;
  $("#view").addEventListener("change", async e => {
    const box = e.target.closest("[data-drop]"); if (!box) return;
    if (e.target.matches(".d-mode")) box.querySelector(".dprev").className = "dprev " + e.target.value;
    if (e.target.matches(".d-file") && e.target.files[0]) { toast("Subiendo foto…");
      try { const path = "drops/" + crypto.randomUUID() + ".jpg", { error } = await sb.storage.from("productos").upload(path, await resize(e.target.files[0], 1200), { contentType: "image/jpeg" }); if (error) throw error;
        const url = sb.storage.from("productos").getPublicUrl(path).data.publicUrl; box.querySelector(".d-img").value = url; box.querySelector(".dprev").innerHTML = `<img src="${url}" alt="">`; toast("Foto subida. Tocá Guardar."); }
      catch (err) { toast("No se pudo subir la foto: " + (err.message || err), true); } }
  });
  $("#view").addEventListener("click", async e => {
    const a = e.target.dataset.a; if (a !== "save-drop" && a !== "del-drop") return;
    const box = e.target.closest("[data-drop]"), id = box.dataset.drop, g = c => box.querySelector(c);
    if (a === "del-drop") { if (!confirm("¿Eliminar este lanzamiento?")) return; const { error } = await sb.from("drops").delete().eq("id", id); if (error) return toast(error.message, true); toast("Eliminado."); await loadDrops(); return render(); }
    const at = new Date(g(".d-at").value), row = { title: g(".d-title").value.trim(), body: g(".d-body").value.trim(), launch_at: isNaN(at) ? null : at.toISOString(), mode: g(".d-mode").value, image_url: g(".d-img").value, product_id: g(".d-prod").value || null, active: g(".d-active").checked };
    if (!row.title || !row.launch_at) return toast("Poné un nombre y la fecha y hora de salida.", true);
    const r = id ? await sb.from("drops").update(row).eq("id", id) : await sb.from("drops").insert(row);
    if (r.error) return toast(r.error.message, true); toast("Lanzamiento guardado."); await loadDrops(); render();
  });
  document.querySelector("#nav").insertAdjacentHTML("beforeend", '<button data-t="drops">Lanzamientos</button><button data-t="vender">Vender más</button>');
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
