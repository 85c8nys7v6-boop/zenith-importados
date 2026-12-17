const Z = window.ZENITH, $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const imgSrc = u => /^https?:\/\//.test(u || "") ? u : String(u || "").split("/").pop();
const money = n => "$" + Number(n).toLocaleString("es-AR");
const ORDER = ["XS","S","M","L","XL","XXL","XXXL"];
const sizeSort = (a, b) => (ORDER.indexOf(a.size) + 1 || 99) - (ORDER.indexOf(b.size) + 1 || 99) || String(a.size).localeCompare(b.size, "es", {numeric: true});
const STATUS = { pendiente_confirmacion: "Pendiente de confirmación", confirmado: "Confirmado", pendiente_pago: "Pendiente de pago", pagado: "Pagado", preparando: "Preparando", entregado: "Entregado / enviado", cancelado: "Cancelado" };
const imgsHtml = arr => arr.map((u, i) => `<div class="th"><img src="${esc(imgSrc(u))}" alt=""><button type="button" class="b" data-a="cover" data-i="${i}">${i ? "Hacer portada" : "Portada ✓"}</button><button type="button" class="b d" data-a="rm-img" data-i="${i}">Quitar</button></div>`).join("");
function setImgs(box, arr) { box.querySelector(".f-imgs").value = JSON.stringify(arr); box.querySelector(".imgs").innerHTML = imgsHtml(arr); }
const sb = supabase.createClient(Z.SUPABASE_URL, Z.SUPABASE_KEY);
let reviews = [], reviewsMissing = false, looks = [], promos = [], promosMissing = false, tab = "productos", products = [], orders = [], draft = false;
function toast(m, bad) { const t = $("#toast"); t.textContent = m; t.className = bad ? "bad" : ""; t.style.display = "block"; clearTimeout(t._t); t._t = setTimeout(() => t.style.display = "none", 4500); }
async function init() {
  const { data: { session } } = await sb.auth.getSession();
  if (session && await isAdmin()) enter(); else { $("#login").hidden = false; $("#app").hidden = true; }
}
async function isAdmin() { const { data } = await sb.from("admins").select("user_id").maybeSingle(); return !!data; }
$("#lf").addEventListener("submit", async e => {
  e.preventDefault(); const f = new FormData(e.target);
  const { error } = await sb.auth.signInWithPassword({ email: f.get("e"), password: f.get("p") });
  if (error) return toast("Email o contraseña incorrectos.", true);
  if (!(await isAdmin())) { await sb.auth.signOut(); return toast("Este usuario no tiene permiso de administrador.", true); }
  enter();
});
$("#out").onclick = async () => { await sb.auth.signOut(); location.reload(); };
async function enter() { $("#login").hidden = true; $("#app").hidden = false; await loadAll(); }
async function loadAll() {
  const [p, o] = await Promise.all([sb.from("products").select("*, variants(*)").order("sort").order("name"), sb.from("orders").select("*").order("created_at", { ascending: false }).limit(200)]);
  if (p.error || o.error) return toast("No se pudieron cargar los datos: " + (p.error || o.error).message, true);
  const pr = await sb.from("promos").select("*").order("created_at", { ascending: false });
  promosMissing = !!pr.error; promos = pr.data || [];
  const lk = await sb.storage.from("productos").list("looks", { limit: 30, sortBy: { column: "created_at", order: "desc" } });
  looks = (lk.data || []).filter(f => /\.jpg$/i.test(f.name));
  const rv = await sb.from("reviews").select("*").order("created_at", { ascending: false });
  reviewsMissing = !!rv.error; reviews = rv.data || [];
  products = p.data; orders = o.data; render();
}
$("#nav").addEventListener("click", e => { if (e.target.dataset.t) { tab = e.target.dataset.t; render(); } });
function render() {
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
  $("#view").innerHTML = tab === "productos" ? viewProducts() : tab === "stock" ? viewStock() : tab === "promos" ? viewPromos() : tab === "looks" ? viewLooks() : tab === "reviews" ? viewReviews() : viewOrders();
}
const guideHtml = u => u ? `<div class="th"><img src="${esc(imgSrc(u))}" alt="Guía de detalles"><button type="button" class="b d" data-a="rm-guide">Quitar</button></div>` : "<span class='sub'>Sin guía cargada.</span>";
function setGuide(box, u) { box.querySelector(".f-guidev").value = u; box.querySelector(".guide").innerHTML = guideHtml(u); }
function prodCard(p) {
  const v = (p.variants || []).slice().sort(sizeSort), n = !p.id, arr = (p.images && p.images.length) ? p.images : (p.image_url ? [p.image_url] : []);
  return `<details class="box" data-pid="${esc(p.id)}" ${n ? "open" : ""}><summary><span>${esc(p.name || "Producto nuevo")}</span><span>${p.id ? `<span class="tag">${p.active ? "Activo" : "Oculto"}</span> ${p.sold_out ? '<span class="tag">Agotado</span>' : ""}` : ""}</span></summary>
  <label>Nombre<input class="f-name" value="${esc(p.name)}"></label>
  <div class="two"><label>Precio (pesos)<input class="f-price" type="number" min="0" inputmode="numeric" value="${p.price ?? ""}"></label><label>Categoría<input class="f-cat" value="${esc(p.category)}" placeholder="Ej: Conjuntos"></label></div>
  <label>Descripción<textarea class="f-desc" rows="3">${esc(p.description)}</textarea></label>
  <div><strong>Fotos</strong> <span class="sub">La primera es la portada.</span><div class="imgs">${imgsHtml(arr)}</div><input class="f-file" type="file" accept="image/*" multiple><input class="f-imgs" type="hidden" value="${esc(JSON.stringify(arr))}"></div>
  <div><strong>Guía de detalles</strong> <span class="sub">Una imagen con medidas y detalles. El cliente la ve con un botón.</span><div class="imgs guide">${guideHtml(p.guide_url)}</div><input class="f-guide" type="file" accept="image/*"><input class="f-guidev" type="hidden" value="${esc(p.guide_url)}"></div>
  <span class="chk"><label><input class="f-active" type="checkbox" ${p.active !== false ? "checked" : ""}>Mostrar en la tienda</label></span>
  <span class="chk"><label><input class="f-sold" type="checkbox" ${p.sold_out ? "checked" : ""}>Marcar agotado</label></span>
  <div><button class="b p" data-a="save-p">Guardar producto</button> ${n ? `<button class="b" data-a="cancel">Cancelar</button>` : `<button class="b d" data-a="del-p">Eliminar</button>`}</div>
  ${n ? "" : `<h3>Colores y talles</h3><div class="colores">${colorsHtml(p)}</div>`}</details>`;
}
const BASE_SIZES = ["S","M","L","XL","XXL"];
const picked = {}; // { color, photo } abierto en cada producto
const colorsOf = p => [...new Set((p.variants || []).map(v => v.color))];
function colorsHtml(p) {
  const colors = colorsOf(p), vs = p.variants || [];
  const photos = (p.images && p.images.length) ? p.images : (p.image_url ? [p.image_url] : []);
  const colorAt = u => (vs.find(v => v.image_url === u) || {}).color;
  const loose = colors.filter(c => !vs.some(v => v.color === c && photos.includes(v.image_url)));
  let sel = picked[p.id];
  if (!sel || (sel.color && !colors.includes(sel.color))) sel = photos.length ? { photo: photos[0], color: colorAt(photos[0]) || "" } : { photo: "", color: colors[0] || "" };
  picked[p.id] = sel;
  const { color, photo } = sel, rows = vs.filter(v => v.color === color);
  let n = photos.indexOf(photo) + 1 || 1; while (colors.includes("Modelo " + n)) n++;
  const sizes = [...new Set([...BASE_SIZES, ...vs.map(v => v.size)])].map(size => ({ size })).sort(sizeSort);
  return `<p class="sub">Tocá una foto y marcá los talles disponibles de esa prenda.</p>
  <div class="imgs">${photos.map(u => { const c = colorAt(u); return `<button type="button" class="ph ${u === photo ? "on" : ""}" data-a="pick-photo" data-url="${esc(u)}"><img src="${esc(imgSrc(u))}" alt=""><span>${c ? esc(c) : "Sin talles"}</span></button>`; }).join("") || "<span class='sub'>Este producto no tiene fotos. Subilas arriba y tocá “Guardar producto”.</span>"}</div>
  ${loose.length ? `<div class="sub">Colores ya cargados sin foto (tocá uno para asignarle la foto elegida):</div><div class="chips">${loose.map(c => `<button type="button" class="b ${c === color ? "p" : ""}" data-a="pick-color" data-color="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
  <div class="panel" data-color="${esc(color)}">
  <label>Nombre o color de esta prenda<input class="c-name" value="${esc(color || "Modelo " + n)}" placeholder="Ej: Rosa"></label>
  <div class="sizes">${sizes.map(({ size }) => { const v = rows.find(x => x.size === size), on = !!v && v.qty > 0;
    return `<div class="sz" data-size="${esc(size)}"><label><input type="checkbox" class="s-on" ${on ? "checked" : ""}>${esc(size)}</label><label class="sub">Cantidad<input class="s-qty" type="number" min="0" inputmode="numeric" value="${on ? v.qty : ""}" placeholder="0"></label></div>`; }).join("")}</div>
  <label>Otro talle (opcional)<input class="c-other" placeholder="Ej: XXXL"></label>
  <button type="button" class="b p" data-a="save-color">Guardar talles</button> ${color ? '<button type="button" class="b d" data-a="del-color">Quitar estos talles</button>' : ""}</div>`;
}
const viewProducts = () => `<button class="b p" data-a="new-p">+ Nuevo producto</button>${draft ? prodCard({ name: "", price: "", category: "", description: "", image_url: "", active: true, sold_out: false, variants: [] }) : ""}${products.map(prodCard).join("") || "<p>Todavía no hay productos.</p>"}`;
function viewStock() {
  return products.map(p => `<div class="box"><strong>${esc(p.name)}</strong> ${p.active ? "" : '<span class="tag">Oculto</span>'} ${p.sold_out ? '<span class="tag">Agotado</span>' : ""}
  <table><tr><th>Talle</th><th>Color</th><th>Cantidad</th></tr>${(p.variants || []).slice().sort(sizeSort).map(v => `<tr><td>${esc(v.size)}</td><td>${esc(v.color)}</td><td class="${v.qty < 1 ? "z" : ""}">${v.qty < 1 ? "Sin stock" : v.qty}</td></tr>`).join("") || '<tr><td colspan="3">Sin combinaciones cargadas</td></tr>'}</table></div>`).join("") || "<p>No hay productos.</p>";
}
function itemHtml(i) {
  const p = products.find(p => (p.variants || []).some(v => v.id === i.variant_id)) || products.find(p => p.name === i.name);
  const v = p && ((p.variants || []).find(v => v.id === i.variant_id) || (p.variants || []).find(v => v.color === i.color && v.image_url));
  const u = p && ((v && v.image_url) || (p.images && p.images[0]) || p.image_url);
  return `<div class="it">${u ? `<a href="${esc(imgSrc(u))}" target="_blank" rel="noopener"><img src="${esc(imgSrc(u))}" alt="${esc(i.name)} ${esc(i.color)}"></a>` : '<span class="nofoto">Sin foto</span>'}<div><strong>${i.qty} x ${esc(i.name)}</strong><br>Talle ${esc(i.size)} · ${esc(i.color)}<br>${money(i.price * i.qty)}</div></div>`;
}
function askDelete(o) {
  const d = document.createElement("dialog"), back = o.stock_deducted;
  d.innerHTML = `<h3 style="margin-top:0">¿Eliminar el pedido #${esc(o.code)}?</h3><p>${esc(o.customer_name)} · ${money(o.total)}<br>No se puede deshacer.</p>
  ${back ? `<label><input type="checkbox" class="back" ${o.status === "entregado" ? "" : "checked"}>Devolver las prendas al stock</label>` : ""}
  <button type="button" class="b d ok">Confirmar y eliminar</button> <button type="button" class="b no">Cancelar</button>`;
  document.body.appendChild(d); d.showModal();
  d.addEventListener("close", () => d.remove());
  d.querySelector(".no").onclick = () => d.close();
  d.querySelector(".ok").onclick = async e => {
    e.target.disabled = true;
    if (d.querySelector(".back")?.checked) { const r = await sb.rpc("set_order_status", { p_id: o.id, p_status: "cancelado" }); if (r.error) { d.close(); return toast(r.error.message, true); } }
    const r = await sb.from("orders").delete().eq("id", o.id); d.close();
    if (r.error) toast(r.error.message, true); else toast("Pedido eliminado.");
    loadAll();
  };
}
$("#view").addEventListener("click", e => {
  if (e.target.dataset.a !== "del-order") return;
  const o = orders.find(o => String(o.id) === e.target.closest("[data-oid]").dataset.oid); if (o) askDelete(o);
});
function viewOrders() {
  return orders.map(o => `<div class="box" data-oid="${esc(o.id)}"><div class="ord-head"><div><strong>#${esc(o.code)}</strong> · ${new Date(o.created_at).toLocaleString("es-AR")}</div><button type="button" class="x-ord" data-a="del-order" aria-label="Eliminar pedido">×</button></div>
  ${esc(o.customer_name)} · <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a><br>${esc(o.delivery)}${o.address ? ": " + esc(o.address) : ""}
  ${o.items.map(itemHtml).join("")}
  ${o.notes ? `<p class="sub">Notas: ${esc(o.notes)}</p>` : ""}<strong>Total ${money(o.total)}</strong> ${o.stock_deducted ? '<span class="tag">Stock descontado</span>' : ""}
  <label>Estado<select class="st">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${k === o.status ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>`).join("") || "<p>Todavía no hay pedidos.</p>";
}
const THEMES = { clasico: "Clásico (negro)", oferta: "Oferta (rojo)", navidad: "Navidad (verde)", verano: "Verano (azul)", rosa: "Rosa" };
function promoState(x) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  return !x.active ? "Apagada" : x.starts_at && x.starts_at > today ? "Programada" : x.ends_at && x.ends_at < today ? "Vencida" : "En la tienda ahora";
}
const promoCard = x => `<div class="box promo" data-promo="${esc(x.id)}">${x.id ? `<span class="tag">${promoState(x)}</span>` : "<strong>Nueva promo</strong>"}
  <label>Título<input class="p-title" value="${esc(x.title)}" placeholder="Ej: Promo de Navidad"></label>
  <label>Texto (opcional)<input class="p-body" value="${esc(x.body)}"></label>
  <div class="two"><label>Descuento %<input class="p-off" type="number" min="0" max="90" inputmode="numeric" value="${x.discount ?? 0}"></label><label>Tema<select class="p-theme">${Object.entries(THEMES).map(([k, l]) => `<option value="${k}" ${k === x.theme ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
  <div class="two"><label>Desde<input class="p-from" type="date" value="${esc(x.starts_at)}"></label><label>Hasta<input class="p-to" type="date" value="${esc(x.ends_at)}"></label></div>
  <span class="chk"><label><input class="p-active" type="checkbox" ${x.active !== false ? "checked" : ""}>Activada</label></span>
  <div><button class="b p" data-a="save-promo">${x.id ? "Guardar" : "Crear promo"}</button> ${x.id ? '<button class="b d" data-a="del-promo">Eliminar</button>' : ""}</div></div>`;
const viewPromos = () => promosMissing ? '<div class="box">Falta actualizar la base: corré promos.sql en Supabase y recargá la página.</div>'
  : `<p class="sub">El descuento se aplica a todos los productos entre las fechas elegidas. Sin fechas, queda hasta que la apagues. Si hay varias a la vez, vale el descuento mayor.</p>${promoCard({})}${promos.map(promoCard).join("")}`;
$("#view").addEventListener("click", async e => {
  const a = e.target.dataset.a; if (a !== "save-promo" && a !== "del-promo") return;
  const box = e.target.closest("[data-promo]"), id = box.dataset.promo, g = c => box.querySelector(c);
  if (a === "del-promo") { if (!confirm("¿Eliminar esta promo?")) return;
    const { error } = await sb.from("promos").delete().eq("id", id); if (error) return toast(error.message, true); toast("Promo eliminada."); return loadAll(); }
  const row = { title: g(".p-title").value.trim(), body: g(".p-body").value.trim(), discount: parseInt(g(".p-off").value || "0", 10), theme: g(".p-theme").value, starts_at: g(".p-from").value || null, ends_at: g(".p-to").value || null, active: g(".p-active").checked };
  if (!row.title || !(row.discount >= 0 && row.discount <= 90)) return toast("Poné un título y un descuento entre 0 y 90.", true);
  if (row.starts_at && row.ends_at && row.ends_at < row.starts_at) return toast("La fecha final es anterior a la inicial.", true);
  const r = id ? await sb.from("promos").update(row).eq("id", id) : await sb.from("promos").insert(row);
  if (r.error) return toast(r.error.message, true); toast("Promo guardada."); loadAll();
});
const viewLooks = () => `<div class="box"><p class="sub">Fotos de personas usando tu ropa. Aparecen en la tienda en “Así queda puesto”. Subí solo fotos tuyas o que tengas permiso para usar.</p><input class="l-file" type="file" accept="image/*" multiple></div>
  <div class="imgs">${looks.map(f => `<div class="th"><img src="${esc(sb.storage.from("productos").getPublicUrl("looks/" + f.name).data.publicUrl)}" alt=""><button type="button" class="b d" data-a="del-look" data-name="${esc(f.name)}">Quitar</button></div>`).join("") || "<p>Todavía no hay fotos.</p>"}</div>`;
$("#view").addEventListener("change", async e => {
  if (!e.target.matches(".l-file") || !e.target.files.length) return;
  toast("Subiendo…");
  try { for (const f of e.target.files) { const { error } = await sb.storage.from("productos").upload("looks/" + crypto.randomUUID() + ".jpg", await resize(f, 1400), { contentType: "image/jpeg" }); if (error) throw error; }
    toast("Fotos publicadas."); } catch (err) { toast("No se pudo subir: " + (err.message || err), true); }
  loadAll();
});
$("#view").addEventListener("click", async e => {
  if (e.target.dataset.a !== "del-look" || !confirm("¿Quitar esta foto?")) return;
  const { error } = await sb.storage.from("productos").remove(["looks/" + e.target.dataset.name]);
  if (error) return toast(error.message, true); toast("Foto quitada."); loadAll();
});
const reviewCard = r => `<div class="box" data-review="${esc(r.id)}">${r.id ? `<span class="tag">${r.visible ? "Visible en la tienda" : "Oculta"}</span>` : "<strong>Nueva reseña</strong>"}
  <label>Nombre del cliente<input class="rv-name" value="${esc(r.name)}" maxlength="60"></label><label>Comentario<textarea class="rv-body" rows="3" maxlength="400">${esc(r.body)}</textarea></label>
  <span class="chk"><label><input class="rv-visible" type="checkbox" ${r.visible ? "checked" : ""}>Mostrar en la tienda</label></span>
  <div><button class="b p" data-a="save-review">${r.id ? "Guardar" : "Agregar"}</button> ${r.id ? '<button class="b d" data-a="del-review">Eliminar</button>' : ""}</div></div>`;
const viewReviews = () => reviewsMissing ? '<div class="box">Falta actualizar la base: corré resenas.sql en Supabase y recargá la página.</div>'
  : `<p class="sub">Cargá comentarios reales de tus clientes, con su permiso. Quedan ocultos hasta que marques “Mostrar en la tienda”.</p>${reviewCard({})}${reviews.map(reviewCard).join("")}`;
$("#view").addEventListener("click", async e => {
  const a = e.target.dataset.a; if (a !== "save-review" && a !== "del-review") return;
  const box = e.target.closest("[data-review]"), id = box.dataset.review, g = c => box.querySelector(c);
  if (a === "del-review") { if (!confirm("¿Eliminar esta reseña?")) return;
    const { error } = await sb.from("reviews").delete().eq("id", id); if (error) return toast(error.message, true); toast("Reseña eliminada."); return loadAll(); }
  const row = { name: g(".rv-name").value.trim(), body: g(".rv-body").value.trim(), visible: g(".rv-visible").checked };
  if (!row.name || !row.body) return toast("Completá nombre y comentario.", true);
  const r = id ? await sb.from("reviews").update(row).eq("id", id) : await sb.from("reviews").insert(row);
  if (r.error) return toast(r.error.message, true); toast("Reseña guardada."); loadAll();
});
function resize(file, max = 1000) {
  return new Promise((ok, no) => { const img = new Image(); img.onload = () => { const r = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.round(img.width * r); c.height = Math.round(img.height * r); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); c.toBlob(b => b ? ok(b) : no(), "image/jpeg", .82); };
    img.onerror = no; img.src = URL.createObjectURL(file); });
}
$("#view").addEventListener("change", async e => {
  if (e.target.matches(".f-file") && e.target.files.length) {
    const box = e.target.closest("details"), files = [...e.target.files], arr = JSON.parse(box.querySelector(".f-imgs").value);
    toast("Subiendo " + files.length + " foto(s)…");
    try { for (const f of files) { const blob = await resize(f), path = crypto.randomUUID() + ".jpg";
        const { error } = await sb.storage.from("productos").upload(path, blob, { contentType: "image/jpeg" }); if (error) throw error;
        arr.push(sb.storage.from("productos").getPublicUrl(path).data.publicUrl); }
      setImgs(box, arr); toast("Fotos subidas. Tocá “Guardar producto”.");
    } catch (err) { toast("No se pudo subir la foto: " + (err.message || err), true); }
    e.target.value = "";
  }
  if (e.target.matches(".f-guide") && e.target.files.length) {
    const box = e.target.closest("details"); toast("Subiendo guía…");
    try { const blob = await resize(e.target.files[0], 1600), path = crypto.randomUUID() + ".jpg";
      const { error } = await sb.storage.from("productos").upload(path, blob, { contentType: "image/jpeg" }); if (error) throw error;
      setGuide(box, sb.storage.from("productos").getPublicUrl(path).data.publicUrl); toast("Guía subida. Tocá “Guardar producto”.");
    } catch (err) { toast("No se pudo subir la guía: " + (err.message || err), true); }
    e.target.value = "";
  }
  if (e.target.matches(".st")) {
    const id = e.target.closest("[data-oid]").dataset.oid, { error } = await sb.rpc("set_order_status", { p_id: id, p_status: e.target.value });
    if (error) toast(error.message, true); else toast("Estado actualizado.");
    await loadAll();
  }
});
$("#view").addEventListener("click", async e => {
  const a = e.target.dataset.a; if (!a) return;
  const box = e.target.closest("details"), pid = box && box.dataset.pid;
  if (a === "cover" || a === "rm-img") { const arr = JSON.parse(box.querySelector(".f-imgs").value), i = +e.target.dataset.i;
    if (a === "rm-img") arr.splice(i, 1); else arr.unshift(arr.splice(i, 1)[0]); return setImgs(box, arr); }
  if (a === "rm-guide") return setGuide(box, "");
  if (a === "new-p") { draft = true; return render(); }
  if (a === "cancel") { draft = false; return render(); }
  if (a === "save-p") {
    const g = c => box.querySelector(c), row = { name: g(".f-name").value.trim(), price: parseInt(g(".f-price").value, 10), category: g(".f-cat").value.trim(), description: g(".f-desc").value.trim(), image_url: JSON.parse(g(".f-imgs").value)[0] || "", images: JSON.parse(g(".f-imgs").value), active: g(".f-active").checked, sold_out: g(".f-sold").checked };
    const guide = g(".f-guidev").value;
    if (guide || products.find(x => String(x.id) === pid)?.guide_url) row.guide_url = guide;
    if (!row.name || !(row.price >= 0)) return toast("Completá el nombre y el precio.", true);
    const r = pid ? await sb.from("products").update(row).eq("id", pid) : await sb.from("products").insert(row);
    if (r.error) return toast(/guide_url/.test(r.error.message) ? "Falta actualizar la base: corré el SQL de la guía en Supabase." : r.error.message, true); draft = false; toast("Producto guardado."); return loadAll();
  }
  if (a === "del-p") { if (!confirm("¿Eliminar este producto y todas sus combinaciones? No se puede deshacer.")) return;
    const { error } = await sb.from("products").delete().eq("id", pid); if (error) return toast(error.message, true); toast("Producto eliminado."); return loadAll(); }
  const p = products.find(x => String(x.id) === pid);
  if (a === "pick-color" || a === "pick-photo") {
    const btn = e.target.closest("[data-a]"), cur = picked[p.id];
    if (a === "pick-photo") { const v = (p.variants || []).find(v => v.image_url === btn.dataset.url); picked[p.id] = { photo: btn.dataset.url, color: v ? v.color : "" }; }
    else picked[p.id] = { photo: cur.photo, color: btn.dataset.color };
    box.querySelector(".colores").innerHTML = colorsHtml(p); return;
  }
  const panel = e.target.closest(".panel"), old = panel && panel.dataset.color;
  if (a === "save-color") {
    const color = panel.querySelector(".c-name").value.trim();
    if (!color) return toast("Poné el nombre del color.", true);
    if (colorsOf(p).some(c => c !== old && c.toLowerCase() === color.toLowerCase())) return toast("Ese color ya existe. Tocalo para editarlo.", true);
    const image_url = picked[p.id].photo;
    const list = [...panel.querySelectorAll(".sz")].map(d => ({ size: d.dataset.size, on: d.querySelector(".s-on").checked, qty: parseInt(d.querySelector(".s-qty").value, 10) }));
    const other = panel.querySelector(".c-other").value.trim().toUpperCase();
    if (other) { const x = list.find(y => y.size === other); if (x) x.on = true; else list.push({ size: other, on: true, qty: 1 }); }
    // Sin tilde = cantidad 0 (no se borra, así los pedidos viejos siguen funcionando). Tildado sin cantidad = 1.
    const rows = list.filter(x => x.on || (p.variants || []).some(v => v.color === old && v.size === x.size))
      .map(x => ({ product_id: p.id, size: x.size, color, image_url, qty: x.on ? (x.qty > 0 ? x.qty : 1) : 0 }));
    if (!rows.length) return toast("Marcá al menos un talle.", true);
    if (old && old !== color) { const r = await sb.from("variants").update({ color }).eq("product_id", p.id).eq("color", old); if (r.error) return toast(r.error.message, true); }
    const r = await sb.from("variants").upsert(rows, { onConflict: "product_id,size,color" });
    if (r.error) return toast(/image_url/.test(r.error.message) ? "Falta actualizar la base: corré actualizar-colores.sql en Supabase." : r.error.message, true);
    picked[p.id] = { photo: image_url, color }; toast("Talles guardados."); return reopen(pid);
  }
  if (a === "del-color") {
    if (!confirm(`¿Quitar todos los talles de ${old}?`)) return;
    const { error } = await sb.from("variants").delete().eq("product_id", p.id).eq("color", old);
    if (error) return toast(error.message, true); delete picked[p.id]; toast("Talles quitados."); return reopen(pid);
  }
});
async function reopen(pid) { await loadAll(); const d = document.querySelector(`[data-pid="${pid}"]`); if (d) d.open = true; }
$("#view").addEventListener("input", e => {
  if (e.target.matches(".s-qty")) e.target.closest(".sz").querySelector(".s-on").checked = +e.target.value > 0;
});
$("#view").addEventListener("change", e => {
  if (!e.target.matches(".s-on")) return; const q = e.target.closest(".sz").querySelector(".s-qty");
  q.value = e.target.checked ? (+q.value > 0 ? q.value : 1) : "";
});
init();
