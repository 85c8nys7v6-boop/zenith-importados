// Pestaña "Combos" del panel: promo "llevando N, cada uno a $X" (ej: 2 shorts a $25.000 c/u).
// Se agrega envolviendo la función global render, igual que extras.js y panel.js.
(function () {
  const DEFAULTS = { title: "Promo navideña", body: "", keyword: "short", min_qty: 2, unit_price: 25000, pickup_only: true, starts_at: "", ends_at: "", active: true };
  const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const state = x => !x.active ? "Apagada" : x.starts_at && x.starts_at > today() ? "Programada" : x.ends_at && x.ends_at < today() ? "Vencida" : "Activa";
  // Qué productos alcanza la palabra clave (se busca en categoría + nombre, sin importar mayúsculas).
  const reach = kw => { const k = String(kw || "").trim().toLowerCase(); return k ? products.filter(p => p.active !== false && ((p.category || "") + " " + (p.name || "")).toLowerCase().includes(k)) : []; };
  const reachText = kw => { const r = reach(kw); return r.length ? "Aplica a: " + r.map(p => p.name).join(", ") : "No coincide con ningún producto visible. Revisá la palabra clave."; };
  const num = s => String(s).trim() === "" ? NaN : Number(s);

  document.head.insertAdjacentHTML("beforeend", `<style>
  .cmb .two>label,.cmb .two>div{min-width:0}.cmb input{min-width:0;max-width:100%}.cmb input[type=date]{-webkit-appearance:none;appearance:none;min-height:42px}
  .cmb .sub{overflow-wrap:anywhere}.cmb .acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}.cmb .acts .b{flex:1 1 140px}
  .cmb .chk{display:block;margin:2px 0}</style>`);

  const card = x => `<div class="box cmb" data-combo="${esc(x.id || "")}">${x.id ? `<span class="tag">${state(x)}</span>` : "<strong>Nuevo combo</strong>"}
    <label>Título<input class="c-title" maxlength="60" value="${esc(x.title)}" placeholder="Ej: Promo navideña"></label>
    <label>Texto (opcional)<input class="c-body" maxlength="140" value="${esc(x.body)}"></label>
    <label>Palabra clave<input class="c-kw" maxlength="40" value="${esc(x.keyword)}" placeholder="Ej: short" autocapitalize="none"></label>
    <p class="sub c-reach">${esc(reachText(x.keyword))}</p>
    <div class="two"><label>Cantidad mínima<input class="c-qty" type="number" min="2" step="1" inputmode="numeric" value="${x.min_qty ?? 2}"></label>
    <label>Precio por unidad ($)<input class="c-px" type="number" min="0" step="1" inputmode="numeric" value="${x.unit_price ?? ""}"></label></div>
    <div class="two"><label>Desde<input class="c-from" type="date" value="${esc(x.starts_at)}"></label><label>Hasta<input class="c-to" type="date" value="${esc(x.ends_at)}"></label></div>
    <span class="chk"><label><input class="c-pick" type="checkbox" ${x.pickup_only !== false ? "checked" : ""}>Solo retirando por el local</label></span>
    <span class="chk"><label><input class="c-active" type="checkbox" ${x.active !== false ? "checked" : ""}>Activada</label></span>
    <div class="acts"><button class="b p" data-a="save-combo">${x.id ? "Guardar" : "Crear"}</button>${x.id ? '<button class="b d" data-a="del-combo">Eliminar</button>' : ""}</div></div>`;

  async function showCombos() {
    const view = $("#view"); view.innerHTML = "<p>Cargando…</p>";
    const r = await sb.from("combos").select("*").order("created_at", { ascending: false });
    if (tab !== "combos") return;
    if (r.error) { view.innerHTML = '<div class="box">Falta preparar la base: corré <b>combos.sql</b> en Supabase y recargá la página.</div>'; return; }
    view.innerHTML = `<p class="sub">Cuando alguien lleva la cantidad mínima de prendas que coinciden con la palabra clave, cada una queda al precio del combo. Si además hay una promo con descuento %, vale el precio más bajo: nunca se suman. Sin fechas, queda hasta que lo apagues.</p>${card(DEFAULTS)}${r.data.map(card).join("")}`;
  }

  const previous = render;
  render = function () {
    if (tab === "combos") { document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.t === tab)); return showCombos(); }
    previous();
  };
  const btn = '<button data-t="combos">Combos</button>', anchor = $('#nav [data-t="promos"]');
  if (anchor) anchor.insertAdjacentHTML("afterend", btn); else $("#nav").insertAdjacentHTML("beforeend", btn);

  $("#view").addEventListener("input", e => {
    if (e.target.matches(".c-kw")) e.target.closest("[data-combo]").querySelector(".c-reach").textContent = reachText(e.target.value);
  });
  $("#view").addEventListener("click", async e => {
    const a = e.target.dataset.a; if (a !== "save-combo" && a !== "del-combo") return;
    const box = e.target.closest("[data-combo]"), id = box.dataset.combo, g = c => box.querySelector(c);
    if (a === "del-combo") {
      if (!confirm("¿Eliminar este combo?")) return;
      const { error } = await sb.from("combos").delete().eq("id", id); if (error) return toast(error.message, true);
      toast("Combo eliminado."); return showCombos();
    }
    const row = { title: g(".c-title").value.trim(), body: g(".c-body").value.trim(), keyword: g(".c-kw").value.trim(), min_qty: num(g(".c-qty").value), unit_price: num(g(".c-px").value),
      pickup_only: g(".c-pick").checked, starts_at: g(".c-from").value || null, ends_at: g(".c-to").value || null, active: g(".c-active").checked };
    if (!row.title) return toast("Poné un título.", true);
    if (!row.keyword) return toast("Poné la palabra clave (por ejemplo: short).", true);
    if (!Number.isInteger(row.min_qty) || row.min_qty < 2) return toast("La cantidad mínima tiene que ser 2 o más.", true);
    if (!Number.isInteger(row.unit_price) || row.unit_price < 0) return toast("Poné un precio por unidad de 0 o más.", true);
    if (row.starts_at && row.ends_at && row.ends_at < row.starts_at) return toast("La fecha final es anterior a la inicial.", true);
    e.target.disabled = true;
    const r = id ? await sb.from("combos").update(row).eq("id", id) : await sb.from("combos").insert(row);
    e.target.disabled = false;
    if (r.error) return toast(r.error.message, true);
    toast(id ? "Combo guardado." : "Combo creado."); showCombos();
  });
})();
