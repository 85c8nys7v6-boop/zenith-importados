// Sección "Próximos lanzamientos" de la tienda: contador + foto oculta hasta la hora de salida.
(function () {
  const box = $("#drops"); if (!box || typeof sb === "undefined" || !sb) return;
  let list = [], timer;
  const left = at => Math.max(0, new Date(at) - Date.now());
  const clock = at => { const s = Math.floor(left(at) / 1000);
    return [[Math.floor(s / 86400), "días"], [Math.floor(s / 3600) % 24, "horas"], [Math.floor(s / 60) % 60, "min"], [s % 60, "seg"]].map(([n, l]) => `<span class="t"><b>${String(n).padStart(2, "0")}</b>${l}</span>`).join(""); };
  const card = x => { const live = left(x.launch_at) === 0, wa = `https://wa.me/${Z.WHATSAPP}?text=${encodeURIComponent("Hola Zenith, avisame cuando salga " + x.title)}`;
    return `<article class="drop"><div class="dimg ${esc(x.mode)} ${live ? "live" : ""}">${x.image_url ? `<img src="${esc(imgSrc(x.image_url))}" alt="${live ? esc(x.title) : ""}" loading="lazy">` : ""}<span class="tag">${live ? "¡Ya salió!" : "Próximo lanzamiento"}</span></div>
    <div class="dtxt"><h3>${esc(x.title)}</h3>${x.body ? `<p>${esc(x.body)}</p>` : ""}${live ? "" : `<div class="dcount" data-at="${esc(x.launch_at)}" aria-label="Cuenta regresiva">${clock(x.launch_at)}</div>`}
    ${live ? (x.product_id ? `<button type="button" class="btn" data-go="${esc(x.product_id)}">Ver y comprar</button>` : '<a class="btn" href="#catalogo">Ver catálogo</a>') : `<a class="btn" href="${esc(wa)}" target="_blank" rel="noopener">Avisame cuando salga</a>`}</div></article>`; };
  function draw() { clearInterval(timer); box.hidden = !list.length; if (!list.length) return;
    box.innerHTML = "<h2>Próximos lanzamientos</h2>" + list.map(card).join(""); timer = setInterval(tick, 1000); }
  function tick() { const cs = [...box.querySelectorAll("[data-at]")]; if (cs.some(c => left(c.dataset.at) === 0)) return draw(); cs.forEach(c => c.innerHTML = clock(c.dataset.at)); }
  box.addEventListener("click", e => { if (e.target.dataset.go) goTo(e.target.dataset.go); });
  sb.from("drops").select("*").eq("active", true).order("launch_at").then(r => { list = (r.data || []).filter(x => new Date(x.launch_at) > Date.now() - 3 * 864e5); draw(); });
})();
