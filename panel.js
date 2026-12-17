// Pestaña Visitas, aviso de pedidos pendientes y mensaje de WhatsApp listo en cada pedido.
(function () {
  const stat = (n, l) => `<div class="box" style="margin:6px 0"><div style="font-size:24px;font-weight:800">${n}</div><div class="sub">${l}</div></div>`;
  const names = { 1: "Hoy", 7: "Últimos 7 días", 30: "Últimos 30 días" };
  async function showVisits() {
    const view = $("#view"); view.innerHTML = "<p>Cargando…</p>";
    const { data, error } = await sb.rpc("visit_stats");
    if (tab !== "visitas") return;
    if (error || !data) { view.innerHTML = '<div class="box">Falta preparar la base: corré <b>visitas.sql</b> en Supabase y recargá.</div>'; return; }
    const max = Math.max(1, ...data.dias.map(x => x.visitas));
    const prod = data.productos.map(x => ({ ...x, name: (products.find(p => String(p.id) === x.ref) || {}).name })).filter(x => x.name);
    view.innerHTML = `<button class="b" data-a="reload-visits" style="margin-top:10px">Actualizar</button>
    <p class="sub">Números aproximados: cada celular o computadora cuenta como una persona. No se cuentan tus visitas si tenés el panel abierto en ese mismo navegador. “WhatsApp” cuenta a quienes tocaron un botón para escribirte, no garantiza que hayan enviado el mensaje.</p>
    ${data.periodos.map(p => `<h3 style="margin:14px 0 0">${names[p.dias]}</h3><div class="two">${stat(p.visitas, "Personas que entraron")}${stat(p.whatsapp, "Tocaron WhatsApp")}</div>${stat(p.pedidos, "Pedidos hechos desde la tienda")}`).join("")}
    <div class="box"><strong>Visitas por día</strong>${data.dias.map(x => `<div style="display:grid;grid-template-columns:48px 1fr 36px;gap:8px;align-items:center;margin-top:6px"><span class="sub">${x.dia.slice(8, 10)}/${x.dia.slice(5, 7)}</span><span style="display:block;height:12px;background:#1b1b1c;width:${x.visitas / max * 100}%"></span><span>${x.visitas}</span></div>`).join("")}</div>
    <div class="box"><strong>Prendas que más interesan (30 días)</strong>${prod.length ? `<table><tr><th>Prenda</th><th>La miraron</th><th>Al carrito</th></tr>${prod.map(x => `<tr><td>${esc(x.name)}</td><td>${x.miraron}</td><td>${x.carrito}</td></tr>`).join("")}</table>` : '<p class="sub">Todavía no hay datos.</p>'}</div>
    <div class="box"><strong>Talles más buscados (30 días)</strong><p class="sub">Sirve para decidir qué talles reponer.</p>${data.talles.length ? `<ul>${data.talles.map(x => `<li>Talle ${esc(x.ref)}: ${x.personas} persona(s)</li>`).join("")}</ul>` : '<p class="sub">Todavía no hay datos.</p>'}</div>`;
  }

  const waNumber = p => { const d = String(p || "").replace(/\D/g, "").replace(/^0/, ""); return d.length === 10 ? "549" + d : d.startsWith("549") && d.length === 13 ? d : ""; };
  function message(o) {
    const hi = `Hola ${o.customer_name}, te escribimos de Zenith. `, n = `tu pedido #${o.code}`, ship = o.delivery === "Envío";
    return ({
      pendiente_confirmacion: `${hi}Recibimos ${n} por ${money(o.total)}. ¿Te lo confirmo?`,
      confirmado: `${hi}Quedó confirmado ${n}. El total es ${money(o.total)}. ¿Coordinamos el pago?`,
      pendiente_pago: `${hi}Te recuerdo que ${n} (${money(o.total)}) está pendiente de pago.`,
      pagado: `${hi}Recibimos el pago de ${n}. ¡Gracias!`,
      preparando: `${hi}Estamos preparando ${n}. ${ship ? "Coordinemos el envío por Uber o DiDi (a cargo del comprador)." : "Coordinemos el retiro."}`,
      entregado: `${hi}¡Gracias por tu compra! ¿Qué te pareció?`
    })[o.status];
  }
  function addButtons() {
    document.querySelectorAll("#view [data-oid]").forEach(box => {
      const o = orders.find(o => String(o.id) === box.dataset.oid), text = o && message(o); if (!text) return;
      const n = waNumber(o.phone);
      box.insertAdjacentHTML("beforeend", `<a class="b" style="display:inline-block;margin-top:8px;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/${n}?text=${encodeURIComponent(text)}">${n ? "Avisar al cliente por WhatsApp" : "Avisar por WhatsApp (elegí el contacto)"}</a>`);
    });
  }
  const previous = render;
  render = function () {
    const pend = orders.filter(o => o.status === "pendiente_confirmacion").length;
    $('#nav [data-t="pedidos"]').textContent = pend ? `Pedidos (${pend} sin confirmar)` : "Pedidos";
    document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.t === tab));
    if (tab === "visitas") return showVisits();
    previous();
    if (tab === "pedidos") addButtons();
  };
  $("#nav").insertAdjacentHTML("afterbegin", '<button data-t="visitas">Visitas</button>');
  $("#view").addEventListener("click", e => { if (e.target.dataset.a === "reload-visits") showVisits(); });
})();
