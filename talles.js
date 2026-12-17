// Recomendador de talle para los shorts Jordan Diamond.
(function () {
  // Línea 2026: [talle, ancho de cintura de lado a lado, largo] en cm. Cambiar acá si cambian las medidas.
  const BASE = [["S", 38, 45], ["M", 40, 46], ["L", 40, 48], ["XL", 42, 50], ["XXL", 44, 52]];
  const table = line => BASE.map(([s, w, l]) => ({ s, w: line === 2027 ? w - 2 : w, l })); // 2027: 2 cm menos de cintura
  const applies = p => /diamond/i.test(p.name) && /short/i.test((p.category || "") + " " + p.name);
  const lineOf = p => /2027/.test(p.name) ? 2027 : 2026;

  // Devuelve uno o dos talles: el más parecido y, si empata o queda muy cerca, el siguiente.
  function recommend(line, w, l) {
    const t = table(line);
    if (w < t[0].w - 2 || w > t[t.length - 1].w + 2) return [];
    // Que quede angosto pesa más que que quede holgado; el largo desempata.
    const score = x => (x.w < w ? 3 : 2) * Math.abs(x.w - w) + (l ? Math.abs(x.l - l) : 0);
    const r = t.map(x => ({ ...x, n: score(x) })).sort((a, b) => a.n - b.n);
    return r.filter(x => x.n - r[0].n <= (l ? 0.5 : 0)).slice(0, 2);
  }

  document.head.insertAdjacentHTML("beforeend", `<style>.talle-btn{margin:0 0 8px;width:100%}.talle-dlg{width:min(440px,calc(100% - 24px));border:0;padding:20px;background:#f2ede2;color:#1b1b1c}.talle-dlg::backdrop{background:#000a}
  .talle-dlg input{width:100%;padding:11px;margin:4px 0 12px;border:1px solid #d9d3c5;font:inherit}.talle-dlg table{width:100%;border-collapse:collapse;font-size:13px;margin-top:14px}.talle-dlg td,.talle-dlg th{border-bottom:1px solid #d9d3c5;padding:5px;text-align:center}
  .talle-dlg form{padding:0}.talle-res a{color:inherit;display:inline-block;margin-top:8px}
  .talle-res{margin-top:14px}.talle-res b{font-size:28px}.talle-res button{margin:6px 6px 0 0}</style>`);
  const dlg = document.createElement("dialog");
  dlg.className = "talle-dlg";
  document.body.appendChild(dlg);
  let product, card;

  function open(p, c) {
    product = p; card = c; const line = lineOf(p);
    dlg.innerHTML = `<div class="head"><h2>¿Cuál es mi talle?</h2><button type="button" class="x" data-t="close" aria-label="Cerrar">×</button></div>
    <p><strong>${esc(p.name)}</strong> · línea ${line}</p><p class="fine">Apoyá sobre una mesa un short que te quede bien y medilo.</p>
    <form><label>Ancho de cintura, de lado a lado (cm)<input name="w" type="number" inputmode="decimal" min="20" max="70" step="0.5" required></label>
    <label>Largo (cm, opcional)<input name="l" type="number" inputmode="decimal" min="25" max="80" step="0.5"></label><button class="big" type="submit">Ver mi talle</button></form>
    <div class="talle-res" role="status"></div>
    <table><tr><th>Talle</th><th>Cintura</th><th>Largo</th></tr>${table(line).map(x => `<tr><td>${x.s}</td><td>${x.w} cm</td><td>${x.l} cm</td></tr>`).join("")}</table>
    <p class="fine">La sugerencia es orientativa. Si dudás, consultanos por WhatsApp.</p>`;
    dlg.showModal();
  }

  dlg.addEventListener("submit", e => {
    e.preventDefault();
    const f = new FormData(e.target), found = recommend(lineOf(product), parseFloat(f.get("w")), parseFloat(f.get("l")) || 0), box = dlg.querySelector(".talle-res");
    const ask = `<a href="https://wa.me/${Z.WHATSAPP}?text=${encodeURIComponent("Hola Zenith, necesito ayuda con el talle de " + product.name + ". Cintura: " + f.get("w") + " cm.")}" target="_blank" rel="noopener">Consultar por WhatsApp</a>`;
    if (!found.length) { box.innerHTML = `<p>Esa medida queda fuera de nuestra tabla.</p>${ask}`; return; }
    const stock = s => !product.sold_out && inStock(product).some(v => v.size === s);
    box.innerHTML = `<p>Tu talle sugerido:</p><b>${found.map(x => x.s).join(" o ")}</b>
    ${found.length > 1 && !f.get("l") ? "<p>Sumá el largo para afinar el resultado.</p>" : ""}
    <div>${found.map(x => stock(x.s) ? `<button type="button" class="chip" data-t="pick" data-size="${x.s}">Elegir ${x.s}</button>` : `<p>El ${x.s} no tiene stock ahora.</p>`).join("")}</div>${ask}`;
  });

  dlg.addEventListener("click", e => {
    if (e.target.dataset.t === "close") return dlg.close();
    if (e.target.dataset.t !== "pick") return;
    const size = e.target.dataset.size, colors = inStock(product).filter(v => v.size === size).map(v => v.color);
    // Mantiene el color elegido si tiene ese talle; si no, pasa al primero que lo tenga.
    const chips = [...card.querySelectorAll(".color")], chip = chips.find(b => b.classList.contains("on") && colors.includes(b.dataset.color)) || chips.find(b => colors.includes(b.dataset.color));
    dlg.close();
    if (!chip) return;
    chip.click();
    const sel = card.querySelector(".size"); sel.value = size; sel.dispatchEvent(new Event("change", { bubbles: true }));
    card.scrollIntoView({ block: "start" });
  });

  // Agrega el botón a las tarjetas cada vez que la tienda las vuelve a dibujar.
  const grid = document.querySelector("#grid");
  function addButtons() {
    grid.querySelectorAll(".card:not(.out)").forEach(c => {
      const p = products.find(p => p.id === c.dataset.id), colors = c.querySelector(".colors");
      if (!p || !applies(p) || !colors || c.querySelector(".talle-btn")) return;
      const b = document.createElement("button"); b.type = "button"; b.className = "chip talle-btn"; b.textContent = "¿Cuál es mi talle?";
      b.onclick = () => open(p, c); colors.before(b);
    });
  }
  new MutationObserver(addButtons).observe(grid, { childList: true });
  addButtons();
})();
