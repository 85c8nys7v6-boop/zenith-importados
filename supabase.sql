-- ZENITH IMPORTADOS · Base de datos. Pegar TODO en Supabase > SQL Editor > Run (una sola vez).

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null, category text default '', description text default '',
  price integer not null check (price >= 0), image_url text default '',
  active boolean not null default true, sold_out boolean not null default false,
  sort integer not null default 0, created_at timestamptz default now());
create table if not exists variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  size text not null, color text not null, qty integer not null default 0 check (qty >= 0),
  unique (product_id, size, color));
create table if not exists orders (
  id uuid primary key default gen_random_uuid(), code text, created_at timestamptz default now(),
  customer_name text, phone text, address text, delivery text, notes text,
  items jsonb not null, total integer not null,
  status text not null default 'pendiente_confirmacion' check (status in
    ('pendiente_confirmacion','confirmado','pendiente_pago','pagado','preparando','entregado','cancelado')),
  stock_deducted boolean not null default false);
create table if not exists admins (user_id uuid primary key references auth.users(id) on delete cascade);

create or replace function is_admin() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from admins where user_id = auth.uid()) $$;

alter table products enable row level security; alter table variants enable row level security;
alter table orders enable row level security;   alter table admins enable row level security;

drop policy if exists p_read on products;   create policy p_read on products for select using (active or is_admin());
drop policy if exists p_admin on products;  create policy p_admin on products for all using (is_admin()) with check (is_admin());
drop policy if exists v_read on variants;   create policy v_read on variants for select using (exists (select 1 from products p where p.id = product_id and (p.active or is_admin())));
drop policy if exists v_admin on variants;  create policy v_admin on variants for all using (is_admin()) with check (is_admin());
drop policy if exists o_admin on orders;    create policy o_admin on orders for all using (is_admin()) with check (is_admin());
drop policy if exists a_self on admins;     create policy a_self on admins for select using (user_id = auth.uid());

-- Fotos
insert into storage.buckets (id, name, public) values ('productos', 'productos', true) on conflict (id) do nothing;
drop policy if exists s_read on storage.objects;  create policy s_read on storage.objects for select using (bucket_id = 'productos');
drop policy if exists s_admin on storage.objects; create policy s_admin on storage.objects for all
  using (bucket_id = 'productos' and is_admin()) with check (bucket_id = 'productos' and is_admin());

-- Crear pedido (lo usa la tienda). Recalcula precios y revisa stock en el servidor. NO descuenta stock.
create or replace function create_order(p_name text, p_phone text, p_address text, p_delivery text, p_notes text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare it jsonb; v record; arr jsonb := '[]'; tot integer := 0; q integer; oid uuid; cd text;
begin
  if coalesce(trim(p_name),'') = '' or coalesce(trim(p_phone),'') = '' then raise exception 'Faltan tus datos de contacto.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then raise exception 'El carrito es inválido.'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    q := (it->>'qty')::int;
    select va.id, va.size, va.color, va.qty as stock, pr.name, pr.price, pr.active, pr.sold_out into v
      from variants va join products pr on pr.id = va.product_id where va.id = (it->>'variant_id')::uuid;
    if not found or not v.active or v.sold_out or q is null or q < 1 or q > v.stock then
      raise exception 'Sin stock suficiente de % (talle %, color %).', coalesce(v.name,'un producto'), v.size, v.color; end if;
    arr := arr || jsonb_build_object('variant_id', v.id, 'name', v.name, 'size', v.size, 'color', v.color, 'price', v.price, 'qty', q);
    tot := tot + v.price * q;
  end loop;
  oid := gen_random_uuid(); cd := upper(substr(replace(oid::text,'-',''),1,6));
  insert into orders (id, code, customer_name, phone, address, delivery, notes, items, total)
  values (oid, cd, left(p_name,80), left(p_phone,30), left(coalesce(p_address,''),160), left(coalesce(p_delivery,''),20), left(coalesce(p_notes,''),300), arr, tot);
  return jsonb_build_object('id', oid, 'code', cd, 'total', tot, 'items', arr);
end $$;

-- Cambiar estado (solo admin). Descuenta stock al confirmar y lo devuelve si se cancela.
create or replace function set_order_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders%rowtype; it jsonb; v variants%rowtype;
begin
  if not is_admin() then raise exception 'No autorizado.'; end if;
  select * into o from orders where id = p_id for update;
  if not found then raise exception 'Pedido inexistente.'; end if;
  if p_status in ('confirmado','pendiente_pago','pagado','preparando','entregado') and not o.stock_deducted then
    for it in select * from jsonb_array_elements(o.items) loop
      select * into v from variants where id = (it->>'variant_id')::uuid for update;
      if not found or v.qty < (it->>'qty')::int then
        raise exception 'No hay stock suficiente de % (talle %, color %). Ajustá el stock o cancelá el pedido.', it->>'name', it->>'size', it->>'color'; end if;
    end loop;
    for it in select * from jsonb_array_elements(o.items) loop
      update variants set qty = qty - (it->>'qty')::int where id = (it->>'variant_id')::uuid; end loop;
    o.stock_deducted := true;
  elsif p_status in ('cancelado','pendiente_confirmacion') and o.stock_deducted then
    for it in select * from jsonb_array_elements(o.items) loop
      update variants set qty = qty + (it->>'qty')::int where id = (it->>'variant_id')::uuid; end loop;
    o.stock_deducted := false;
  end if;
  update orders set status = p_status, stock_deducted = o.stock_deducted where id = p_id;
end $$;

-- Productos iniciales (solo si la tabla está vacía)
do $$ begin
  if not exists (select 1 from products) then
    insert into products (name, category, description, price, image_url, sold_out, sort) values
      ('Jordan Diamond','Shorts','Short deportivo negro con detalles blancos.',30000,'assets/products/jordan-diamond.jpg',false,1),
      ('Conjunto Nocta','Conjuntos','Conjunto Nocta. Disponible únicamente en rojo, talle XL.',45000,'assets/products/nocta.jpg',false,2),
      ('Conjunto Tascani','Conjuntos','Sin stock por el momento.',45000,'assets/products/tascani.jpg',true,3);
    insert into variants (product_id, size, color, qty) select id, s, 'Negro', 0 from products, unnest(array['S','M','L','XL','XXL']) s where name = 'Jordan Diamond';
    insert into variants (product_id, size, color, qty) select id, 'XL', 'Rojo', 1 from products where name = 'Conjunto Nocta';
  end if;
end $$;
