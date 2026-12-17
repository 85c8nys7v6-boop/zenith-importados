// Cuenta visitas y toques (sin datos personales). Si falla, la tienda sigue funcionando igual.
(function () {
  const Z = window.ZENITH;
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  // No contar al dueño: si en este navegador hay una sesión del panel iniciada, no se registra nada.
  try { if (Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k))) return; } catch (e) {}
  let id = get("zenith_vid");
  if (!/^[0-9a-f-]{36}$/.test(id || "")) {
    id = "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
    try { localStorage.setItem("zenith_vid", id); } catch (e) {}
  }
  const sent = new Set();
  function log(kind, ref = "") {
    const key = kind + ref; if (sent.has(key)) return; sent.add(key);
    fetch(Z.SUPABASE_URL + "/rest/v1/rpc/log_event", { method: "POST", keepalive: true, headers: { apikey: Z.SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ p_visitor: id, p_kind: kind, p_ref: ref }) }).catch(() => {});
  }
  log("visita");
  document.addEventListener("click", e => {
    if (e.target.closest(`a[href*="wa.me/${Z.WHATSAPP}"]`)) log("whatsapp");
    const size = e.target.closest("#size-filter [data-size]");
    if (size && size.dataset.size) log("talle", size.dataset.size);
    const card = e.target.closest("#grid .card");
    if (!card) return;
    if (e.target.closest(".main, .thumbs img, .color, .guide-btn, .talle-btn")) log("producto", card.dataset.id);
    if (e.target.closest(".add")) log("carrito", card.dataset.id);
  }, true);
  // El pedido se envía abriendo WhatsApp sin tocar un link.
  document.querySelector("#form")?.addEventListener("submit", () => log("whatsapp"));
})();
