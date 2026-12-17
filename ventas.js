// Pestaña "Vender más": resumen, textos para publicar y códigos QR. Se apoya en admin.js (mismos datos).
(function () {
  const base = location.origin + location.pathname.replace(/[^/]*$/, "");
  const insta = String(Z.INSTAGRAM || "").replace(/^.*instagram\.com\//i, "").replace(/[@\/\s]|\?.*$/g, "");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const _render = render;
  render = function () {
    if (tab !== "vender") return _render();
    document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
    $("#view").innerHTML = viewVender(); drawQR();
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
    return `<h2 style="margin:6px 0">Resumen</h2><div class="two">${stat(money(sum(paid)), "Cobrado este mes")}${stat(paid.length ? money(Math.round(sum(paid) / paid.length)) : "—", "Compra promedio")}${stat(pend.length, "Pedidos por confirmar")}${stat(money(sum(toCollect)), "Confirmado, por cobrar")}</div>
    <div class="box"><strong>Lo más pedido</strong>${top.length ? `<ol>${top.map(([n, q]) => `<li>${esc(n)} — ${q} u.</li>`).join("")}</ol>` : '<p class="sub">Todavía no hay pedidos.</p>'}<p class="sub">Calculado con los últimos 200 pedidos, sin los cancelados.</p></div>
    <div class="box"><strong>Stock bajo (2 o menos)</strong>${low.length ? `<ul>${low.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : '<p class="sub">Nada por agotarse.</p>'}</div>
    <h2>Textos para publicar</h2><p class="sub">Listos para Instagram, Estados de WhatsApp o mensajes. Podés editarlos antes de copiar.${off() ? ` Incluyen la promo vigente (${off()}% OFF).` : ""}</p>
    ${sell.map(p => `<div class="box" data-sell="${esc(p.id)}"><strong>${esc(p.name)}</strong><textarea rows="7">${esc(postText(p))}</textarea><div style="margin-top:8px"><button class="b p" data-a="copy-txt">Copiar texto</button> <button class="b" data-a="wa-txt">Enviar por WhatsApp</button></div></div>`).join("") || "<p>No hay productos con stock para promocionar.</p>"}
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
  document.querySelector("#nav").insertAdjacentHTML("beforeend", '<button data-t="vender">Vender más</button>');
  $("#view").addEventListener("change", e => { if (e.target.id === "qr-to") drawQR(); });
  $("#view").addEventListener("click", e => {
    const a = e.target.dataset.a, box = e.target.closest("[data-sell]"), txt = box && box.querySelector("textarea");
    if (a === "copy-txt") copy(txt.value);
    else if (a === "wa-txt") window.open("https://wa.me/?text=" + encodeURIComponent(txt.value), "_blank", "noopener");
    else if (a === "copy-link") copy(base);
    else if (a === "dl-qr") $("#qr").toBlob(b => { const l = document.createElement("a"); l.href = URL.createObjectURL(b); l.download = "zenith-qr.png"; l.click(); });
  });
})();
