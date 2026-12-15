let cart = [];
let activeFilter = "Todos";
let latestOrder = "";

const money = n => new Intl.NumberFormat("es-AR",{style:"currency",currency:"ARS",maximumFractionDigits:0}).format(n);
const grid = document.querySelector("#product-grid");
const cartPanel = document.querySelector("#cart-panel");
const overlay = document.querySelector("#overlay");
const dialog = document.querySelector("#checkout-dialog");

function renderProducts(){
  const term = document.querySelector("#search").value.toLowerCase();
  const visible = PRODUCTS.filter(p => (activeFilter==="Todos" || p.brand===activeFilter) && (p.name+" "+p.brand+" "+p.category).toLowerCase().includes(term));
  grid.innerHTML = visible.map(p => {
    const out = p.stock === "out";
    const sizeOptions = p.sizes.map(s=>`<option value="${s}">${s}</option>`).join("");
    const colorOptions = p.colors.map(c=>`<option value="${c}">${c}</option>`).join("");
    return `
    <article class="product-card">
      <div class="product-image">${p.image ? `<img src="${p.image}" alt="${p.name}" style="width:100%;height:100%;object-fit:cover">` : `<span>Z</span><small>FOTO DEL PRODUCTO</small>`}</div>
      <div class="product-meta"><div><h3>${p.name}</h3><p>${p.category} · ${p.brand}</p></div><div class="product-price">${money(p.price)}</div></div>
      <p class="stock-note">${out ? "AGOTADO" : p.stock==="limited" ? "DISPONIBILIDAD LIMITADA" : "DISPONIBLE · COLORES A CONSULTAR"}</p>
      ${!out ? `<div class="variant-selects">
        <label>Talle<select class="size-choice" data-size="${p.id}">${sizeOptions}</select></label>
        <label>Color<select class="color-choice" data-color="${p.id}">${colorOptions}</select></label>
      </div>` : ""}
      <button class="add-button" data-add="${p.id}" ${out?"disabled":""}>${out?"SIN STOCK":"AGREGAR AL CARRITO +"}</button>
    </article>`;
  }).join("") || "<p>No encontramos productos.</p>";
}
function renderCart(){
  document.querySelector("#cart-count").textContent = cart.reduce((s,x)=>s+x.qty,0);
  document.querySelector("#cart-items").innerHTML = cart.length ? cart.map(x=>`<div class="cart-row"><div><strong>${x.name}</strong><small>Talle: ${x.size} · Color: ${x.color} · Cantidad: ${x.qty}</small></div><div>${money(x.price*x.qty)}<br><button class="remove" data-remove="${x.key}">Quitar</button></div></div>`).join("") : '<p class="empty">Todavía no agregaste productos.</p>';
  const total = cart.reduce((s,x)=>s+(x.price*x.qty),0);
  document.querySelector("#cart-total").textContent = money(total);
  document.querySelector("#checkout").disabled = !cart.length;
}
function openCart(){cartPanel.classList.add("open");cartPanel.setAttribute("aria-hidden","false");overlay.hidden=false}
function closeCart(){cartPanel.classList.remove("open");cartPanel.setAttribute("aria-hidden","true");overlay.hidden=true}
grid.addEventListener("click",e=>{
  const id=e.target.dataset.add;if(!id)return;
  const p=PRODUCTS.find(x=>x.id===id);if(!p || p.stock==="out")return;
  const size=document.querySelector(`[data-size="${id}"]`).value;
  const color=document.querySelector(`[data-color="${id}"]`).value;
  const key=`${id}|${size}|${color}`;
  const item=cart.find(x=>x.key===key);
  if(item)item.qty++;else cart.push({...p,key,size,color,qty:1});
  renderCart();
});
document.querySelector("#cart-items").addEventListener("click",e=>{
  const key=e.target.dataset.remove;if(!key)return;cart=cart.filter(x=>x.key!==key);renderCart();
});
document.querySelector("#filters").addEventListener("click",e=>{
  const f=e.target.dataset.filter;if(!f)return;activeFilter=f;
  document.querySelectorAll(".filter").forEach(b=>b.classList.toggle("active",b.dataset.filter===f));renderProducts();
});
document.querySelector("#search").addEventListener("input",renderProducts);
document.querySelector("#open-cart").addEventListener("click",openCart);
document.querySelector("#close-cart").addEventListener("click",closeCart);
overlay.addEventListener("click",closeCart);
document.querySelector("#checkout").addEventListener("click",()=>{
  closeCart();
  const lines=cart.map(x=>`${x.qty} x ${x.name} — Talle ${x.size}, color ${x.color} — ${money(x.price*x.qty)}`).join("\n");
  document.querySelector("#order-preview").textContent=lines;
  dialog.showModal();
});
document.querySelector("#close-dialog").addEventListener("click",()=>dialog.close());
document.querySelector("#order-form").addEventListener("submit",e=>{
  e.preventDefault();
  const d=new FormData(e.currentTarget);
  const lines=cart.map(x=>`${x.qty} x ${x.name} — Talle ${x.size}, color ${x.color} — ${money(x.price*x.qty)}`).join("\n");
  latestOrder=`PEDIDO ZENITH IMPORTADOS\nNombre: ${d.get("name")}\nContacto: ${d.get("contact")}\nLocalidad: ${d.get("city")}\nEntrega: ${d.get("delivery")}\nProductos:\n${lines}\nSubtotal estimado: ${money(cart.reduce((s,x)=>s+x.price*x.qty,0))}\nNotas: ${d.get("notes")||"Sin notas"}\n\nPedido sujeto a confirmación final de stock y costo de envío.`;
  document.querySelector("#order-result").hidden=false;
});
document.querySelector("#copy-order").addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText(latestOrder);document.querySelector("#copy-order").textContent="¡Copiado!";}
  catch{window.prompt("Copiá el resumen del pedido:",latestOrder);}
});
document.querySelector("#year").textContent=new Date().getFullYear();
renderProducts();renderCart();
