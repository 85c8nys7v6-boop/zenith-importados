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
let tab = "productos", products = [], orders = [], draft = false;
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
  products = p.data; orders = o.data; render();
}
$("#nav").addEventListener("click", e => { if (e.target.dataset.t) { tab = e.target.dataset.t; render(); } });
function render() {
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
  $("#view").innerHTML = tab === "productos" ? viewProducts() : tab === "stock" ? viewStock() : viewOrders();
}
function prodCard(p) {
  const v = (p.variants || []).slice().sort(sizeSort), n = !p.id, arr = (p.images && p.images.length) ? p.images : (p.image_url ? [p.image_url] : []);
  return `<details class="box" data-pid="${esc(p.id)}" ${n ? "open" : ""}><summary><span>${esc(p.name || "Producto nuevo")}</span><span>${p.id ? `<span class="tag">${p.active ? "Activo" : "Oculto"}</span> ${p.sold_out ? '<span class="tag">Agotado</span>' : ""}` : ""}</span></summary>
  <label>Nombre<input class="f-name" value="${esc(p.name)}"></label>
  <div class="two"><label>Precio (pesos)<input class="f-price" type="number" min="0" inputmode="numeric" value="${p.price ?? ""}"></label><label>Categoría<input class="f-cat" value="${esc(p.category)}" placeholder="Ej: Conjuntos"></label></div>
  <label>Descripción<textarea class="f-desc" rows="3">${esc(p.description)}</textarea></label>
  <div><strong>Fotos</strong> <span class="sub">La primera es la portada.</span><div class="imgs">${imgsHtml(arr)}</div><input class="f-file" type="file" accept="image/*" multiple><input class="f-imgs" type="hidden" value="${esc(JSON.stringify(arr))}"></div>
  <span class="chk"><label><input class="f-active" type="checkbox" ${p.active !== false ? "checked" : ""}>Mostrar en la tienda</label></span>
  <span class="chk"><label><input class="f-sold" type="checkbox" ${p.sold_out ? "checked" : ""}>Marcar agotado</label></span>
  <div><button class="b p" data-a="save-p">Guardar producto</button> ${n ? `<button class="b" data-a="cancel">Cancelar</button>` : `<button class="b d" data-a="del-p">Eliminar</button>`}</div>
  ${n ? "" : `<h3>Talles, colores y cantidades</h3><p class="sub">Cada fila es una combinación. Cantidad 0 = no se muestra como disponible.</p>
  ${v.map(x => `<div class="vr" data-vid="${esc(x.id)}"><label>Talle<input class="v-size" value="${esc(x.size)}"></label><label>Color<input class="v-color" value="${esc(x.color)}"></label><label>Cant.<input class="v-qty" type="number" min="0" value="${x.qty}"></label><div class="bt"><button class="b p" data-a="save-v">Guardar</button><button class="b d" data-a="del-v">Eliminar</button></div></div>`).join("")}
  <div class="vr" data-vid=""><label>Talle<input class="v-size" placeholder="M"></label><label>Color<input class="v-color" placeholder="Negro"></label><label>Cant.<input class="v-qty" type="number" min="0" value="0"></label><div class="bt"><button class="b p" data-a="save-v">Agregar combinación</button></div></div>`}</details>`;
}
const viewProducts = () => `<button class="b p" data-a="new-p">+ Nuevo producto</button>${draft ? prodCard({ name: "", price: "", category: "", description: "", image_url: "", active: true, sold_out: false, variants: [] }) : ""}${products.map(prodCard).join("") || "<p>Todavía no hay productos.</p>"}`;
function viewStock() {
  return products.map(p => `<div class="box"><strong>${esc(p.name)}</strong> ${p.active ? "" : '<span class="tag">Oculto</span>'} ${p.sold_out ? '<span class="tag">Agotado</span>' : ""}
  <table><tr><th>Talle</th><th>Color</th><th>Cantidad</th></tr>${(p.variants || []).slice().sort(sizeSort).map(v => `<tr><td>${esc(v.size)}</td><td>${esc(v.color)}</td><td class="${v.qty < 1 ? "z" : ""}">${v.qty < 1 ? "Sin stock" : v.qty}</td></tr>`).join("") || '<tr><td colspan="3">Sin combinaciones cargadas</td></tr>'}</table></div>`).join("") || "<p>No hay productos.</p>";
}
function viewOrders() {
  return orders.map(o => `<div class="box" data-oid="${esc(o.id)}"><strong>#${esc(o.code)}</strong> · ${new Date(o.created_at).toLocaleString("es-AR")}<br>
  ${esc(o.customer_name)} · <a href="tel:${esc(o.phone)}">${esc(o.phone)}</a><br>${esc(o.delivery)}${o.address ? ": " + esc(o.address) : ""}
  <p>${o.items.map(i => `${i.qty} x ${esc(i.name)} (${esc(i.size)}, ${esc(i.color)}) — ${money(i.price * i.qty)}`).join("<br>")}</p>
  ${o.notes ? `<p class="sub">Notas: ${esc(o.notes)}</p>` : ""}<strong>Total ${money(o.total)}</strong> ${o.stock_deducted ? '<span class="tag">Stock descontado</span>' : ""}
  <label>Estado<select class="st">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${k === o.status ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>`).join("") || "<p>Todavía no hay pedidos.</p>";
}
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
  if (a === "new-p") { draft = true; return render(); }
  if (a === "cancel") { draft = false; return render(); }
  if (a === "save-p") {
    const g = c => box.querySelector(c), row = { name: g(".f-name").value.trim(), price: parseInt(g(".f-price").value, 10), category: g(".f-cat").value.trim(), description: g(".f-desc").value.trim(), image_url: JSON.parse(g(".f-imgs").value)[0] || "", images: JSON.parse(g(".f-imgs").value), active: g(".f-active").checked, sold_out: g(".f-sold").checked };
    if (!row.name || !(row.price >= 0)) return toast("Completá el nombre y el precio.", true);
    const r = pid ? await sb.from("products").update(row).eq("id", pid) : await sb.from("products").insert(row);
    if (r.error) return toast(r.error.message, true); draft = false; toast("Producto guardado."); return loadAll();
  }
  if (a === "del-p") { if (!confirm("¿Eliminar este producto y todas sus combinaciones? No se puede deshacer.")) return;
    const { error } = await sb.from("products").delete().eq("id", pid); if (error) return toast(error.message, true); toast("Producto eliminado."); return loadAll(); }
  const row = e.target.closest(".vr"), vid = row && row.dataset.vid;
  if (a === "save-v") {
    const v = { size: row.querySelector(".v-size").value.trim().toUpperCase(), color: row.querySelector(".v-color").value.trim(), qty: parseInt(row.querySelector(".v-qty").value, 10) };
    if (!v.size || !v.color || !(v.qty >= 0)) return toast("Completá talle, color y cantidad.", true);
    const r = vid ? await sb.from("variants").update(v).eq("id", vid) : await sb.from("variants").insert({ ...v, product_id: pid });
    if (r.error) return toast(r.error.code === "23505" ? "Ya existe esa combinación de talle y color." : r.error.message, true);
    toast("Stock guardado."); const open = pid; await loadAll(); const d = document.querySelector(`[data-pid="${open}"]`); if (d) d.open = true; return;
  }
  if (a === "del-v") { if (!confirm("¿Eliminar esta combinación?")) return; const { error } = await sb.from("variants").delete().eq("id", vid);
    if (error) return toast(error.message, true); toast("Eliminado."); await loadAll(); const d = document.querySelector(`[data-pid="${pid}"]`); if (d) d.open = true; }
});
init();
