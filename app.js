const Z = window.ZENITH, $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const imgSrc = u => /^https?:\/\//.test(u || "") ? u : String(u || "").split("/").pop();
const pics = p => (p.images && p.images.length ? p.images : [p.image_url]).filter(Boolean);
const money = n => "$" + Number(n).toLocaleString("es-AR");
const ORDER = ["XS","S","M","L","XL","XXL","XXXL"];
const sizeSort = (a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99) || String(a).localeCompare(b, "es", {numeric: true});
let combos = [], delivery = "Retiro";
let sb, products = [], cart = [], cat = "Todos", wanted = "", onlyFavs = false, favs = [], linked = new URLSearchParams(location.search).get("p");
try { favs = JSON.parse(localStorage.getItem("zenith_favs") || "[]"); } catch (e) { favs = []; }
try { cart = JSON.parse(localStorage.getItem("zenith_cart") || "[]"); } catch (e) { cart = []; }
const save = () => { try { localStorage.setItem("zenith_cart", JSON.stringify(cart)); } catch (e) {} };
const inStock = p => (p.variants || []).filter(v => v.qty > 0);
const isAvail = p => !p.sold_out && inStock(p).length > 0;
const findV = (p, size, color) => (p.variants || []).find(v => v.size === size && v.color === color);

const rank = p => /short/i.test(p.category || "") ? 0 : /conjunto/i.test(p.category || "") ? 1 : 2;
const lowStock = p => inStock(p).reduce((s, v) => s + v.qty, 0) <= 2;
const priceHtml = p => p.price < p.base ? `<strong><s>${money(p.base)}</s> ${money(p.price)}</strong>` : `<strong>${money(p.price)}</strong>`;
// ---- Combos ("llevando 2, cada uno a $X"). El navegador solo muestra: el servidor (create_order) recalcula el precio final. ----
const comboKey = c => String(c.keyword || "").trim().toLowerCase();
const comboHits = (c, p) => !!comboKey(c) && ((p.category || "") + " " + (p.name || "")).toLowerCase().includes(comboKey(c));
const comboOn = c => !c.pickup_only || delivery === "Retiro";
const comboFor = p => combos.filter(c => comboHits(c, p) && c.unit_price < p.price).sort((a, b) => a.unit_price - b.unit_price)[0];
// ¿Alguna prenda del carrito sale más barata con este combo? (si ya está más barata por la promo %, no tiene sentido avisar)
const comboHelps = c => cart.some(x => { const p = products.find(p => p.id === x.pid); return p && comboHits(c, p) && x.price > c.unit_price; });
const comboUnits = c => cart.reduce((s, x) => { const p = products.find(p => p.id === x.pid); return s + (p && comboHits(c, p) ? x.qty : 0); }, 0);
// Precio de cada prenda en el carrito: el MÁS BAJO entre el de lista (ya con el descuento %) y el del combo alcanzado. Nunca se suman.
function unitPrice(x) {
  const p = products.find(p => p.id === x.pid); let u = x.price;
  if (p) combos.forEach(c => { if (comboHits(c, p) && comboOn(c) && comboUnits(c) >= c.min_qty && c.unit_price < u) u = c.unit_price; });
  return u;
}
const unitHtml = x => { const u = unitPrice(x); return u < x.price ? `<s>${money(x.price)}</s> <b class="combo-px">${money(u)}</b> c/u` : `${money(x.price)} c/u`; };
const until = c => c.ends_at ? ` · hasta el ${c.ends_at.slice(8, 10)}/${c.ends_at.slice(5, 7)}` : "";
const comboTag = p => { const c = isAvail(p) && comboFor(p); return c ? `<span class="combo-tag">Llevando ${c.min_qty}: ${money(c.unit_price)} c/u${c.pickup_only ? " · retirando" : ""}</span>` : ""; };
const comboBanner = ps => combos.filter(c => ps.some(p => comboHits(c, p) && c.unit_price < p.price)).map(c => `<div class="combo-banner"><strong>${esc(c.title)}</strong> Llevando ${c.min_qty} o más, cada uno a <b>${money(c.unit_price)}</b>${c.pickup_only ? " · comprando por la web y retirando por el local" : ""}${until(c)}${c.body ? `<span>${esc(c.body)}</span>` : ""}</div>`).join("");
function comboNote() {
  return combos.map(c => {
    const n = comboUnits(c); if (!n || !comboHelps(c)) return "";
    const px = money(c.unit_price), where = c.pickup_only ? " retirando por el local" : "";
    if (n < c.min_qty) return `<p class="combo-note-i"><b>${esc(c.title)}:</b> sumá ${c.min_qty - n} más y cada uno queda a ${px}${where}.</p>`;
    if (!comboOn(c)) return `<p class="combo-note-i"><b>${esc(c.title)}:</b> con envío vuelve al precio normal. Retirando por el local, cada uno queda a ${px}.</p>`;
    return `<p class="combo-note-i ok"><b>${esc(c.title)} aplicada:</b> cada uno a ${px}${where}.</p>`;
  }).join("");
}
document.head.insertAdjacentHTML("beforeend", `<style>
.combo-banner{background:var(--accent,#1b1b1c);color:#fff;padding:12px 14px;margin:0 0 16px;line-height:1.35;overflow-wrap:anywhere}.combo-banner b{background:#fff;color:var(--accent,#1b1b1c);padding:1px 8px;margin:0 2px}.combo-banner span{display:block;font-size:.9em;opacity:.9;margin-top:4px}
.combo-tag{display:block;margin:0 0 6px;padding:4px 8px;background:#e3ddcf;font-weight:700;font-size:13px}
.combo-note{padding:8px 16px 0}.combo-note-i{margin:0 0 6px;padding:8px 10px;background:#e3ddcf;font-size:14px}.combo-note-i.ok{background:#dcebdf;color:#17603a}
.combo-px{color:#8a2d20}</style>`);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let promoTimer, clockTimer, slideTimer, slide = 0;
function timeLeft(date) {
  const s = Math.max(0, Math.floor((new Date(date + "T23:59:59-03:00") - Date.now()) / 1000));
  return [[Math.floor(s / 86400), "días"], [Math.floor(s / 3600) % 24, "horas"], [Math.floor(s / 60) % 60, "min"], [s % 60, "seg"]]
    .map(([n, l]) => `<span class="t"><b>${String(n).padStart(2, "0")}</b>${l}</span>`).join("");
}
async function loadReviews() {
  const { data } = await sb.from("reviews").select("*").eq("visible", true).order("created_at", { ascending: false });
  const list = (data || []).filter(r => r.visible);
  $("#reviews").hidden = !list.length;
  $("#review-list").innerHTML = list.map(r => `<blockquote><p>${esc(r.body)}</p><footer>${esc(r.name)}</footer></blockquote>`).join("");
}
async function loadLooks() {
  const bucket = sb.storage?.from("productos"); if (!bucket) return;
  const { data } = await bucket.list("looks", { limit: 30, sortBy: { column: "created_at", order: "desc" } });
  const list = (data || []).filter(f => /\.jpg$/i.test(f.name));
  $("#looks").hidden = !list.length;
  $("#strip").innerHTML = list.map(f => `<button type="button"><img src="${esc(bucket.getPublicUrl("looks/" + f.name).data.publicUrl)}" alt="Prenda de Zenith puesta" loading="lazy"></button>`).join("");
}
function showPromos(list) {
  const box = $("#promo"); clearInterval(promoTimer); clearInterval(clockTimer); box.hidden = !list.length;
  document.body.dataset.theme = list.length ? list[0].theme : "clasico";
  if (!list.length) return;
  let i = 0; const draw = () => { const x = list[i++ % list.length];
    box.innerHTML = `<div class="promo-in"><strong>${esc(x.title)}</strong>${x.discount ? ` <b>${x.discount}% OFF</b>` : ""}${x.body ? ` <span>${esc(x.body)}</span>` : ""}${x.ends_at ? `<div class="count"><em>Termina en</em><div data-end="${esc(x.ends_at)}">${timeLeft(x.ends_at)}</div></div>` : ""}</div>`; };
  clockTimer = setInterval(() => box.querySelectorAll("[data-end]").forEach(c => c.innerHTML = timeLeft(c.dataset.end)), 1000);
  draw(); if (list.length > 1) promoTimer = setInterval(draw, 4500);
}
function renderCarousel() {
  const list = [...products].sort((x, y) => rank(x) - rank(y)).filter(p => pics(p)[0]), box = $("#carousel"); clearInterval(slideTimer);
  box.hidden = !list.length; if (!list.length) return;
  box.innerHTML = list.map(p => { const src = esc(imgSrc(pics(p)[0])), ok = isAvail(p);
    return `<article class="slide"><img class="bg" src="${src}" alt=""><img class="shot" src="${src}" alt="${esc(p.name)}">
    <div class="txt"><span class="kicker">${esc(p.category || "Colección")} · Temporada 2026/27</span><h2>${esc(p.name)}</h2>${ok ? priceHtml(p) : "<strong>Sin stock por ahora</strong>"}
    <button type="button" class="btn" data-go="${esc(p.id)}">${ok ? "Comprar" : "Ver"}</button></div></article>`; }).join("")
    + (list.length > 1 ? `<div class="dots">${list.map((p, i) => `<button type="button" data-n="${i}" aria-label="${esc(p.name)}"></button>`).join("")}</div>` : "");
  const draw = n => { slide = (n + list.length) % list.length;
    box.querySelectorAll(".slide").forEach((s, i) => { s.classList.toggle("on", i === slide); s.inert = i !== slide; });
    box.querySelectorAll(".dots button").forEach((d, i) => d.classList.toggle("on", i === slide)); };
  const play = () => { clearInterval(slideTimer); if (!calm && list.length > 1) slideTimer = setInterval(() => draw(slide + 1), 4500); };
  box.onclick = e => {
    if (e.target.dataset.n !== undefined) { draw(+e.target.dataset.n); play(); }
    if (e.target.matches(".shot")) openProduct(list[slide], e.target.getAttribute("src"));
    if (e.target.dataset.go) goTo(e.target.dataset.go);
  };
  let x0 = null; box.ontouchstart = e => { x0 = e.touches[0].clientX; clearInterval(slideTimer); };
  box.ontouchend = e => { const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) draw(slide + (dx < 0 ? 1 : -1)); play(); };
  draw(slide); play();
}
async function load() {
  if (!Z || /PEGAR/.test(Z.SUPABASE_URL)) { $("#grid").innerHTML = "<p>La tienda se está configurando. Volvé en unos minutos.</p>"; return; }
  sb = sb || supabase.createClient(Z.SUPABASE_URL, Z.SUPABASE_KEY);
  const { data, error } = await sb.from("products").select("*, variants(*)").eq("active", true).order("sort").order("name");
  if (error) { $("#grid").innerHTML = "<p>No pudimos cargar los productos. Probá de nuevo en un momento.</p>"; return; }
  const pr = await sb.from("promos").select("*").eq("active", true);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const live = (pr.data || []).filter(x => (!x.starts_at || x.starts_at <= today) && (!x.ends_at || x.ends_at >= today)).sort((a, b) => b.discount - a.discount);
  const off = live.length ? live[0].discount : 0;
  const cb = await sb.from("combos").select("*").eq("active", true);
  combos = (cb.data || []).filter(x => (!x.starts_at || x.starts_at <= today) && (!x.ends_at || x.ends_at >= today));
  products = (data || []).map(p => ({ ...p, base: p.price, price: Math.round(p.price * (100 - off) / 100) }));
  showPromos(live);
  loadLooks();
  loadReviews();
  reconcile(); renderFilters(); renderSizeFilter(); renderProducts(); renderCart(); renderCarousel();
  if (linked) { goTo(linked); linked = null; }
}
function reconcile() {
  cart = cart.filter(x => { const p = products.find(p => p.id === x.pid), v = p && (p.variants || []).find(v => v.id === x.vid);
    if (!p || !v || p.sold_out || v.qty < 1) return false;
    x.max = v.qty; x.price = p.price; x.qty = Math.min(x.qty, v.qty); return true; });
  save();
}
function renderFilters() {
  if (!$("#filters")) return;
  const cats = ["Todos", ...new Set(products.map(p => p.category).filter(Boolean))];
  $("#filters").innerHTML = cats.length > 2 ? cats.map(c => `<button class="chip ${c === cat ? "on" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join(" ") : "";
}
function renderSizeFilter() {
  const sizes = [...new Set(products.filter(isAvail).flatMap(p => inStock(p).map(v => v.size)))].sort(sizeSort);
  if (!sizes.includes(wanted)) wanted = "";
  $("#size-filter").innerHTML = ["", ...sizes].map(s => `<button type="button" class="chip ${s === wanted && !onlyFavs ? "on" : ""}" data-size="${esc(s)}">${esc(s || "Todos")}</button>`).join("")
    + `<button type="button" class="chip ${onlyFavs ? "on" : ""}" data-favs="1">♥ Favoritos (${products.filter(p => favs.includes(p.id)).length})</button>`;
}
function goTo(id) {
  wanted = ""; onlyFavs = false; $("#search").value = ""; renderSizeFilter(); renderProducts();
  const card = [...document.querySelectorAll(".card")].find(c => c.dataset.id === id); if (!card) return;
  card.scrollIntoView({ block: "start" }); card.classList.add("flash"); setTimeout(() => card.classList.remove("flash"), 2500);
}
function renderProducts() {
  const t = $("#search").value.toLowerCase();
  const list = products.filter(p => (p.name + " " + (p.category || "")).toLowerCase().includes(t)
    && (!onlyFavs || favs.includes(p.id)) && (!wanted || (isAvail(p) && inStock(p).some(v => v.size === wanted))));
  const colorPhoto = (p, color) => (p.variants || []).find(v => v.color === color && v.image_url)?.image_url || pics(p)[0];
  const cardHtml = ({ p, only }) => {
    const ok = isAvail(p), cover = only ? colorPhoto(p, only) : pics(p)[0];
    const colors = only ? [only] : [...new Set(inStock(p).map(v => v.color))];
    return `<article class="card ${ok ? "" : "out"}" data-id="${esc(p.id)}" ${only ? `data-only="${esc(only)}"` : ""}><div class="ph"><button type="button" class="fav ${favs.includes(p.id) ? "on" : ""}" aria-pressed="${favs.includes(p.id)}" aria-label="Guardar en favoritos">♥</button><img class="main" src="${esc(imgSrc(cover))}" alt="${esc(p.name)}" loading="lazy">${ok ? (lowStock(p) ? '<span class="badge low">Últimas unidades</span>' : "") : '<span class="badge">Agotado</span>'}</div>${!only && pics(p).length > 1 ? `<div class="thumbs">${pics(p).map((u, i) => `<img src="${esc(imgSrc(u))}" alt="Foto ${i + 1}" class="${i ? "" : "on"}">`).join("")}</div>` : ""}
    <div class="meta"><h3>${esc(p.name)}${only ? ` · ${esc(only)}` : ""}</h3>${priceHtml(p)}</div>${comboTag(p)}<p class="desc">${esc(p.description)}</p>${p.guide_url ? '<button type="button" class="chip guide-btn">Ver guía de detalles</button>' : ""}
    ${ok ? `<div class="colors">${colors.map((c, i) => `<button type="button" class="chip color ${i ? "" : "on"}" data-color="${esc(c)}">${esc(c)}</button>`).join("")}</div>
    <div class="sel"><label>Talle<select class="size"></select></label>
    <label>Cant.<input class="q" type="number" min="1" value="1" inputmode="numeric"></label></div>
    <button class="add">Agregar al carrito</button><p class="msg" role="status"></p>` : ""}
    <div class="links"><a href="https://wa.me/${Z.WHATSAPP}?text=${encodeURIComponent((ok ? "Hola Zenith, quiero consultar por " : "Hola Zenith, avisame cuando vuelva ") + p.name)}" target="_blank" rel="noopener">${ok ? "Consultar" : "Avisame cuando vuelva"}</a><a href="https://wa.me/?text=${encodeURIComponent("Mirá " + p.name + " en Zenith: " + location.origin + location.pathname + "?p=" + p.id)}" target="_blank" rel="noopener">Compartir</a></div></article>`;
  };
  const groups = [["shorts", "Shorts"], ["conjuntos", "Conjuntos"], ["mas", "Más productos"]];
  const cardsOf = p => wanted ? [...new Set(inStock(p).filter(v => v.size === wanted).map(v => v.color))].map(only => ({ p, only })) : [{ p }];
  $("#grid").innerHTML = groups.map(([id, title], i) => { const items = list.filter(p => rank(p) === i).flatMap(cardsOf);
    if (id === "mas" && !items.length) return "";
    return `<section class="block" id="${id}"><h2>${title}</h2>${comboBanner(items.map(x => x.p))}${items.length ? `<div class="grid">${items.map(cardHtml).join("")}</div>` : `<p>${t || wanted || onlyFavs ? "No hay productos con ese filtro." : "Pronto sumamos novedades."}</p>`}</section>`; }).join("");
  document.querySelectorAll(".card:not(.out)").forEach(card => card.dataset.only ? refill(card) : initCard(card));
  if (wanted) document.querySelectorAll(".card:not(.out)").forEach(card => {
    card.querySelector(".size").value = wanted; setMax(card);
  });
}
const colorOf = card => card.querySelector(".color.on")?.dataset.color;
function refill(card) {
  const p = products.find(p => p.id === card.dataset.id);
  const sizes = inStock(p).filter(v => v.color === colorOf(card)).map(v => v.size).sort(sizeSort);
  card.querySelector(".size").innerHTML = sizes.map(s => `<option>${esc(s)}</option>`).join("");
  setMax(card);
}
function showColorPhoto(card) {
  const p = products.find(p => p.id === card.dataset.id), v = (p.variants || []).find(v => v.color === colorOf(card) && v.image_url);
  if (!v) return;
  const main = card.querySelector(".main"); main.src = imgSrc(v.image_url);
  card.querySelectorAll(".thumbs img").forEach(t => t.classList.toggle("on", t.getAttribute("src") === imgSrc(v.image_url)));
}
// Muestra los talles de la foto elegida. Fotos sin talles cargados no cambian la selección.
function pickPhoto(card, src) {
  const p = products.find(p => p.id === card.dataset.id), v = (p.variants || []).find(v => v.image_url && imgSrc(v.image_url) === src);
  if (!v || !card.querySelector(".sel")) return;
  card.querySelectorAll(".color").forEach(b => b.classList.toggle("on", b.dataset.color === v.color));
  refill(card);
  card.querySelector(".msg").textContent = colorOf(card) ? "" : "Sin talles disponibles para esta foto.";
}
function initCard(card) {
  const src = card.querySelector(".main").getAttribute("src"), p = products.find(p => p.id === card.dataset.id);
  const v = inStock(p).find(v => v.image_url && imgSrc(v.image_url) === src);
  if (v) pickPhoto(card, src); else { refill(card); showColorPhoto(card); }
}
function setMax(card) {
  const p = products.find(p => p.id === card.dataset.id), v = findV(p, card.querySelector(".size").value, colorOf(card));
  const q = card.querySelector(".q"); q.max = v ? v.qty : 1; if (+q.value > +q.max) q.value = q.max;
}
$("#grid").addEventListener("change", e => {
  if (e.target.matches(".size")) setMax(e.target.closest(".card"));
});
$("#grid").addEventListener("click", e => {
  if (e.target.matches(".fav")) {
    const id = e.target.closest(".card").dataset.id, on = !favs.includes(id);
    favs = on ? [...favs, id] : favs.filter(x => x !== id);
    try { localStorage.setItem("zenith_favs", JSON.stringify(favs)); } catch (err) {}
    document.querySelectorAll(".card").forEach(c => { if (c.dataset.id !== id) return; const b = c.querySelector(".fav"); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); renderSizeFilter(); if (onlyFavs) renderProducts(); return;
  }
  if (e.target.matches(".thumbs img")) {
    const card = e.target.closest(".card"), main = card.querySelector(".main"), src = e.target.src;
    card.querySelectorAll(".thumbs img").forEach(t => t.classList.toggle("on", t === e.target));
    pickPhoto(card, e.target.getAttribute("src"));
    main.style.opacity = 0; setTimeout(() => { main.src = src; main.style.opacity = 1; }, 150); return;
  }
  if (e.target.matches(".guide-btn")) {
    const p = products.find(p => p.id === e.target.closest(".card").dataset.id);
    openViewer("Guía de detalles", [imgSrc(p.guide_url)]); return;
  }
  if (e.target.matches(".card .main")) return openProduct(products.find(p => p.id === e.target.closest(".card").dataset.id), e.target.getAttribute("src"));
  if (e.target.matches(".color")) {
    const card = e.target.closest(".card");
    card.querySelectorAll(".color").forEach(b => b.classList.toggle("on", b === e.target));
    card.querySelector(".msg").textContent = ""; refill(card); showColorPhoto(card); return;
  }
  if (!e.target.matches(".add")) return;
  const card = e.target.closest(".card"), p = products.find(p => p.id === card.dataset.id), msg = card.querySelector(".msg");
  const size = card.querySelector(".size").value, color = colorOf(card), v = findV(p, size, color);
  const qty = parseInt(card.querySelector(".q").value, 10);
  if (!v || v.qty < 1) { msg.textContent = "Esa combinación ya no está disponible."; return; }
  if (!(qty >= 1)) { msg.textContent = "Elegí una cantidad válida."; return; }
  const it = cart.find(x => x.vid === v.id), total = (it ? it.qty : 0) + qty;
  if (total > v.qty) { msg.textContent = `Solo quedan ${v.qty} unidades de ${size} en ${color}${it ? " (ya tenés " + it.qty + " en el carrito)" : ""}.`; return; }
  if (it) { it.qty = total; it.max = v.qty; } else cart.push({ vid: v.id, pid: p.id, name: p.name, size, color, price: p.price, qty, max: v.qty });
  save(); renderCart(); msg.style.color = "#1f6b3a"; msg.textContent = "Agregado al carrito."; setTimeout(() => { msg.textContent = ""; msg.style.color = ""; }, 2000);
});
// Visor de fotos a pantalla completa: flechas, deslizar, teclado y toque para acercar.
const viewer = document.createElement("dialog");
viewer.className = "viewer";
viewer.innerHTML = '<div class="v-top"><span class="v-title"></span><button type="button" class="v-close" aria-label="Cerrar">×</button></div><div class="v-stage"><img alt=""></div><button type="button" class="v-nav prev" aria-label="Foto anterior">‹</button><button type="button" class="v-nav next" aria-label="Foto siguiente">›</button><div class="v-hint">Tocá la foto para acercar</div>';
document.body.appendChild(viewer);
const vImg = viewer.querySelector("img"), stage = viewer.querySelector(".v-stage");
let shots = [], at = 0, vTitle = "";
function showShot(n) {
  at = (n + shots.length) % shots.length; stage.classList.remove("zoomed"); vImg.src = shots[at]; vImg.alt = vTitle;
  viewer.querySelector(".v-title").textContent = vTitle + (shots.length > 1 ? ` · ${at + 1}/${shots.length}` : "");
  viewer.querySelectorAll(".v-nav").forEach(b => b.hidden = shots.length < 2);
}
function openViewer(title, list, start = 0) { vTitle = title; shots = list; showShot(Math.max(0, start)); viewer.showModal(); }
viewer.querySelector(".v-close").onclick = () => viewer.close();
viewer.querySelector(".prev").onclick = () => showShot(at - 1);
viewer.querySelector(".next").onclick = () => showShot(at + 1);
viewer.addEventListener("keydown", e => { if (e.key === "ArrowLeft") showShot(at - 1); if (e.key === "ArrowRight") showShot(at + 1); });
vImg.onclick = e => {
  const r = vImg.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
  if (stage.classList.toggle("zoomed")) { stage.scrollLeft = fx * stage.scrollWidth - stage.clientWidth / 2; stage.scrollTop = fy * stage.scrollHeight - stage.clientHeight / 2; }
};
let tx = null, ty = 0;
stage.addEventListener("touchstart", e => { tx = e.touches.length === 1 ? e.touches[0].clientX : null; ty = e.touches[0].clientY; }, { passive: true });
stage.addEventListener("touchend", e => {
  if (tx === null || stage.classList.contains("zoomed") || shots.length < 2) return;
  const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) showShot(at + (dx < 0 ? 1 : -1));
});
function openProduct(p, src) { const list = pics(p).map(imgSrc); if (!list.includes(src)) list.unshift(src); openViewer(p.name, list, list.indexOf(src)); }
$("#strip").addEventListener("click", e => { if (e.target.matches("img")) { const all = [...$("#strip").querySelectorAll("img")]; openViewer("Así queda puesto", all.map(i => i.getAttribute("src")), all.indexOf(e.target)); } });
$("#filters")?.addEventListener("click", e => { if (e.target.dataset.cat) { cat = e.target.dataset.cat; renderFilters(); renderProducts(); } });
$("#search").addEventListener("input", renderProducts);
const sum = () => cart.reduce((s, x) => s + unitPrice(x) * x.qty, 0);
function renderCart() {
  $("#cart-count").textContent = cart.reduce((s, x) => s + x.qty, 0);
  $("#items").innerHTML = cart.length ? cart.map(x => `<div class="row"><div><strong>${esc(x.name)}</strong><small>Talle ${esc(x.size)} · ${esc(x.color)} · ${unitHtml(x)}</small>
  <div class="qty"><button data-d="-1" data-k="${esc(x.vid)}" aria-label="Menos">−</button><span>${x.qty}</span><button data-d="1" data-k="${esc(x.vid)}" aria-label="Más">+</button><button class="link" data-rm="${esc(x.vid)}">Quitar</button></div></div><strong>${money(unitPrice(x) * x.qty)}</strong></div>`).join("") : '<p class="empty">Todavía no agregaste productos.</p>';
  { const n = comboNote(), box = $("#combo-note"); if (box) { box.innerHTML = n; box.hidden = !n; } }
  $("#total").textContent = money(sum()); $("#checkout").disabled = !cart.length;
  const units = cart.reduce((s, x) => s + x.qty, 0), bar = $("#cart-bar");
  bar.hidden = !units; bar.innerHTML = `<span>Ver carrito · ${units}</span><strong>${money(sum())}</strong>`;
  document.body.classList.toggle("has-bar", !!units);
  const more = cart.length ? products.filter(p => isAvail(p) && !cart.some(x => x.pid === p.id)).slice(0, 2) : [];
  $("#more").hidden = !more.length;
  $("#more").innerHTML = "<b>Completá tu compra</b>" + more.map(p => `<button type="button" data-more="${esc(p.id)}"><img src="${esc(imgSrc(pics(p)[0]))}" alt=""><span>${esc(p.name)}<br>${money(p.price)}</span><em>Ver</em></button>`).join("");
}
$("#items").addEventListener("click", e => {
  const k = e.target.dataset.k, rm = e.target.dataset.rm;
  if (rm) cart = cart.filter(x => x.vid !== rm);
  else if (k) { const it = cart.find(x => x.vid === k), n = it.qty + +e.target.dataset.d; if (n < 1) cart = cart.filter(x => x !== it); else if (n <= it.max) it.qty = n; }
  save(); renderCart();
});
const openCart = () => { $("#cart-panel").classList.add("open"); $("#cart-panel").setAttribute("aria-hidden", "false"); $("#overlay").hidden = false; };
const closeCart = () => { $("#cart-panel").classList.remove("open"); $("#cart-panel").setAttribute("aria-hidden", "true"); $("#overlay").hidden = true; };
$("#open-cart").onclick = openCart; $("#close-cart").onclick = closeCart; $("#overlay").onclick = closeCart;
$("#cart-bar").onclick = openCart;
$("#more").addEventListener("click", e => { const b = e.target.closest("[data-more]"); if (b) { closeCart(); goTo(b.dataset.more); } });
$("#size-filter").addEventListener("click", e => {
  const d = e.target.dataset; if (d.size === undefined && !d.favs) return;
  if (d.favs) { onlyFavs = !onlyFavs; wanted = ""; } else { wanted = d.size; onlyFavs = false; }
  renderSizeFilter(); renderProducts();
});
const insta = String(Z.INSTAGRAM || "").replace(/^.*instagram\.com\//i, "").replace(/[@\/\s]|\?.*$/g, "");
if (insta) {
  document.querySelectorAll(".ig").forEach(a => { a.href = "https://www.instagram.com/" + encodeURIComponent(insta) + "/"; a.hidden = false; });
  $(".ig-block").hidden = false; $(".ig-btn span").textContent = "@" + insta;
  const logo = new Image();
  logo.onload = () => document.querySelectorAll(".ig svg").forEach(s => { const i = logo.cloneNode(); i.className = "ig-logo"; i.alt = ""; s.closest(".ig").classList.add("has-logo"); s.replaceWith(i); });
  logo.src = "instagram.png";
}
function previewOrder() {
  $("#prev").textContent = cart.map(x => `${x.qty} x ${x.name} (${x.size}, ${x.color}) — ${money(unitPrice(x) * x.qty)}`).join("\n") + "\nTotal: " + money(sum()) + (envOf2() ? " (sin envío)" : "");
}
const envOf2 = () => delivery === "Envío";
$("#checkout").onclick = () => {
  closeCart();
  delivery = $("#delivery").value; renderCart(); previewOrder();
  $("#order-msg").textContent = ""; $("#dlg").showModal();
};
$("#close-dlg").onclick = () => $("#dlg").close();
$("#delivery").onchange = e => { const env = e.target.value === "Envío"; $("#addr-wrap").hidden = !env; $("#ship-note").hidden = !env; $("#address").required = env; $("#pay-wrap").hidden = env; $("#pay").disabled = env; delivery = e.target.value; renderCart(); previewOrder(); };
const envOf = d => d.get("delivery") === "Envío";
const noteOf = d => (envOf(d) ? "[Envío a cotizar] " : "[Pago: " + d.get("pay") + "] ") + (d.get("notes") || "");
$("#form").addEventListener("submit", async e => {
  e.preventDefault(); const d = new FormData(e.target), btn = $("#send"), msg = $("#order-msg"); msg.style.color = ""; msg.textContent = "";
  if (!cart.length) return; btn.disabled = true; btn.textContent = "Preparando pedido…";
  const { data, error } = await sb.rpc("create_order", { p_name: d.get("name"), p_phone: d.get("phone"), p_address: d.get("address") || "", p_delivery: d.get("delivery"), p_notes: noteOf(d), p_items: cart.map(x => ({ variant_id: x.vid, qty: x.qty })) });
  btn.disabled = false; btn.textContent = "Enviar pedido por WhatsApp";
  if (error) { msg.textContent = error.message + " Revisá tu carrito."; await load(); return; }
  const lines = data.items.map((x, i) => `${i + 1}. ${x.name} - Talle ${x.size} - Color ${x.color}\n    ${x.qty} x ${money(x.price)} = ${money(x.price * x.qty)}`).join("\n");
  const text = `*PEDIDO ZENITH IMPORTADOS* #${data.code}\n\n*Cliente:* ${d.get("name")}\n*Teléfono:* ${d.get("phone")}\n*Entrega:* ${d.get("delivery")}${envOf(d) ? " (a cotizar)" : "\n*Pago:* " + d.get("pay")}${d.get("address") ? "\n*Dirección:* " + d.get("address") : ""}\n\n*Productos:*\n${lines}\n\n*TOTAL: ${money(data.total)}*${envOf(d) ? " (sin envío)" : ""}${d.get("notes") ? "\n\n*Notas:* " + d.get("notes") : ""}\n\nQuedo atento/a a la confirmación de stock y al link de pago. ¡Gracias!`;
  const url = `https://wa.me/${Z.WHATSAPP}?text=${encodeURIComponent(text)}`;
  cart = []; save(); renderCart(); load();
  msg.style.color = "#1f6b3a"; msg.innerHTML = `Pedido #${esc(data.code)} listo. <a href="${esc(url)}" target="_blank" rel="noopener">Si WhatsApp no se abrió, tocá acá</a>. Recordá tocar “Enviar” dentro de WhatsApp.`;
  location.href = url;
});
const wa = text => `https://wa.me/${Z.WHATSAPP}?text=${encodeURIComponent(text)}`;
$("#wa-consulta").href = wa("Hola Zenith, tengo una consulta.");
$("#wa-mayor").href = $("#wa-mayor2").href = wa("Hola Zenith, quiero consultar por ventas mayoristas.");
$("#bubble-btn").onclick = () => { const m = $("#bubble-menu"); m.hidden = !m.hidden; $("#bubble-btn").setAttribute("aria-expanded", String(!m.hidden)); };
if (!calm && "IntersectionObserver" in window) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }));
  document.querySelectorAll("main > section").forEach(s => { s.classList.add("reveal"); io.observe(s); });
}
$("#year").textContent = new Date().getFullYear();
$("#wa-link").href = `https://wa.me/${Z.WHATSAPP}`;
load();
