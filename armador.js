// Armador de conjuntos: remera (arriba) + short (abajo), con vista previa unida.
// Usa los productos que ya cargás en el panel: remeras (categoría o nombre con "remera") y shorts (con "short").
// El stock y el precio salen de cada producto; en el carrito entran como dos prendas.
(function () {
  const text = p => (p.category || "") + " " + (p.name || "");
  const isTee = p => /remera/i.test(text(p));
  const isShort = p => /short/i.test(text(p)) && !isTee(p);
  const sel = { top: {}, bot: {} };
  let sec, link;
  const list = k => products.filter(p => isAvail(p) && (k === "top" ? isTee(p) : isShort(p)));
  const colorsOf = p => [...new Set(inStock(p).map(v => v.color))];
  const sizesOf = (p, c) => inStock(p).filter(v => v.color === c).map(v => v.size).sort(sizeSort);
  const photo = (p, c) => (p.variants || []).find(v => v.color === c && v.image_url)?.image_url || pics(p)[0];

  // Deja la selección válida (producto, color y talle con stock) y devuelve lo elegido.
  function fix(k) {
    const ps = list(k), s = sel[k], p = ps.find(x => x.id === s.pid) || ps[0];
    if (!p) { sel[k] = {}; return null; }
    const cs = colorsOf(p), color = cs.includes(s.color) ? s.color : cs[0], zs = sizesOf(p, color), size = zs.includes(s.size) ? s.size : zs[0];
    sel[k] = { pid: p.id, color, size }; return { p, color, size };
  }

  document.head.insertAdjacentHTML("beforeend", `<style>
  #armador .arm-pv{width:min(340px,100%);margin:0 auto 18px;background:#cfc8b8;border-radius:4px;overflow:hidden}
  #armador .arm-im{height:min(300px,78vw);display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:zoom-in}
  #armador .arm-im+.arm-im{margin-top:-18px}
  #armador .arm-im img{max-width:100%;max-height:100%;object-fit:contain;display:block;filter:drop-shadow(0 3px 7px rgba(0,0,0,.35))}
  #armador .arm-hint{text-align:center;font-size:12px;color:#5b5850;margin:-8px 0 14px}
  #armador .arm-blk{background:#fff;border:1px solid var(--line);padding:14px;margin-bottom:12px}
  #armador .arm-blk h3{margin:0 0 6px;font:800 18px/1.2 'Archivo',sans-serif}
  #armador .arm-l{margin:10px 0 4px;font-size:12px;font-weight:700;color:#5b5850}
  #armador .arm-ch{display:flex;flex-wrap:wrap;gap:6px}
  #armador .arm-tot{display:flex;justify-content:space-between;align-items:baseline;margin:6px 2px 12px;gap:10px}
  #armador .arm-tot strong{font-size:22px}#armador .arm-add{width:100%}
  </style>`);

  const chips = (k, f, items, cur) => items.map(([v, label]) => `<button type="button" class="chip ${v === cur ? "on" : ""}" data-arm="${k}" data-f="${f}" data-v="${esc(v)}">${esc(label)}</button>`).join("");
  const block = (k, title, c) => `<div class="arm-blk"><h3>${title}</h3>
    <p class="arm-l">Modelo</p><div class="arm-ch">${chips(k, "pid", list(k).map(x => [x.id, x.name]), c.p.id)}</div>
    <p class="arm-l">Color</p><div class="arm-ch">${chips(k, "color", colorsOf(c.p).map(x => [x, x]), c.color)}</div>
    <p class="arm-l">Talle</p><div class="arm-ch">${chips(k, "size", sizesOf(c.p, c.color).map(x => [x, x]), c.size)}</div>
    <p class="arm-l">Precio</p>${priceHtml(c.p)}</div>`;
  const img = (c, alt) => `<div class="arm-im"><img src="${esc(imgSrc(photo(c.p, c.color)))}" alt="${esc(alt)}"></div>`;

  function render() {
    const top = fix("top"), bot = fix("bot");
    if (!sec) {
      sec = document.createElement("section"); sec.className = "block"; sec.id = "armador";
      $("#catalogo").insertAdjacentElement("afterbegin", sec);
      const menu = document.querySelector(".menu");
      if (menu) { menu.insertAdjacentHTML("afterbegin", '<a href="#armador" id="arm-link">Armá tu conjunto</a>'); link = $("#arm-link"); }
      sec.addEventListener("click", onClick);
    }
    const ok = !!(top && bot); sec.hidden = !ok; if (link) link.hidden = !ok;
    if (!ok) return;
    const msg = sec.querySelector(".msg")?.textContent || "";
    sec.innerHTML = `<h2>Armá tu conjunto</h2><p>Elegí la remera y el short, y mirá cómo queda.</p>
      <div class="arm-pv">${img(top, top.p.name)}${img(bot, bot.p.name)}</div><p class="arm-hint">Tocá una foto para verla grande</p>
      ${block("top", "Remera", top)}${block("bot", "Short", bot)}
      <div class="arm-tot"><span>Total del conjunto</span><strong>${money(top.p.price + bot.p.price)}</strong></div>
      <button type="button" class="add arm-add" id="arm-add">Agregar conjunto al carrito</button><p class="msg" role="status">${esc(msg)}</p>`;
  }

  function onClick(e) {
    if (e.target.matches(".arm-im img")) { const c = fix(e.target.closest(".arm-im").nextElementSibling ? "top" : "bot"); if (c) openViewer(c.p.name + " · " + c.color, [e.target.getAttribute("src")]); return; }
    const b = e.target.closest("[data-arm]");
    if (b) { const s = sel[b.dataset.arm]; s[b.dataset.f] = b.dataset.v; if (b.dataset.f === "pid") { delete s.color; delete s.size; } render(); return; }
    if (!e.target.matches("#arm-add")) return;
    const msg = sec.querySelector(".msg"); msg.style.color = ""; msg.textContent = "";
    const picks = ["top", "bot"].map(k => { const c = fix(k); return c && { ...c, v: findV(c.p, c.size, c.color) }; });
    if (picks.some(c => !c || !c.v || c.v.qty < 1)) { msg.textContent = "Esa combinación ya no está disponible."; return; }
    for (const c of picks) { const it = cart.find(x => x.vid === c.v.id);
      if ((it ? it.qty : 0) + 1 > c.v.qty) { msg.textContent = `Solo quedan ${c.v.qty} unidades de ${c.p.name} (talle ${c.size}, ${c.color})${it ? " y ya tenés " + it.qty + " en el carrito" : ""}.`; return; } }
    for (const c of picks) { const it = cart.find(x => x.vid === c.v.id);
      if (it) { it.qty += 1; it.max = c.v.qty; } else cart.push({ vid: c.v.id, pid: c.p.id, name: c.p.name, size: c.size, color: c.color, price: c.p.price, qty: 1, max: c.v.qty }); }
    save(); renderCart(); msg.style.color = "#1f6b3a"; msg.textContent = "Conjunto agregado al carrito.";
    setTimeout(() => { if (msg.textContent === "Conjunto agregado al carrito.") { msg.textContent = ""; msg.style.color = ""; } }, 2500);
  }

  // Se dibuja cada vez que la tienda recarga los productos.
  const previous = renderProducts;
  renderProducts = function () { previous(); render(); };
  if (products.length) render();
})();
