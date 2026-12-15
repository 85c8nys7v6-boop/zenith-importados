# Zenith Importados · Guía paso a paso

Tiempo estimado: 30–40 minutos. No pagues nada ni cargues tarjetas. Si algún sitio te pide pagar o poner tarjeta, parate y avisame.

## Paso 1 · Crear la base de datos (Supabase)
1. Entrá a https://supabase.com y tocá **Start your project** → registrate (con GitHub o email).
2. Tocá **New project**. Nombre: `zenith`. Elegí una contraseña de base de datos y guardala. Región: **South America (São Paulo)**. Plan: **Free**.
3. Esperá 2 minutos a que termine de crearse.
4. Menú izquierdo → **SQL Editor** → **New query**. Abrí el archivo `supabase.sql` de esta carpeta (con el Bloc de notas o TextEdit), copiá TODO, pegalo y tocá **Run**. Debe decir "Success".

## Paso 2 · Crear tu usuario administrador
1. Menú izquierdo → **Authentication** → **Users** → **Add user** → **Create new user**.
2. Poné tu email y una contraseña fuerte. Dejá tildado **Auto Confirm User**. Tocá **Create**.
3. Volvé a **SQL Editor** → **New query**, pegá esto (cambiando TU_EMAIL por el email que acabás de usar) y tocá **Run**:
```
insert into admins (user_id) select id from auth.users where email = 'TU_EMAIL';
```
4. Para que nadie más pueda registrarse: **Authentication** → **Sign In / Providers** (o **Settings**) → apagá **Allow new users to sign up**.

## Paso 3 · Conectar la tienda con la base de datos
1. En Supabase: **Project Settings** (engranaje) → **API Keys** (o **API**).
2. Copiá la **Project URL** y la clave **Publishable key** (empieza con `sb_publishable_`; si ves "anon public", sirve igual).
3. Abrí `config.js` y reemplazá `PEGAR_AQUI_PROJECT_URL` y `PEGAR_AQUI_PUBLISHABLE_KEY` entre las comillas. Tu WhatsApp ya está cargado.
> NUNCA copies la clave `service_role` ni `secret`. Esas sí son privadas.

## Paso 4 · Subir todo a GitHub
1. Entrá a tu repositorio en github.com (el de tu tienda actual).
2. **Descomprimí el ZIP** en tu computadora o celular. Tiene que quedar una carpeta con `index.html`, `admin.html`, etc.
3. Borrá los archivos viejos: abrí cada uno (`index.html`, `styles.css`, `products.js`, `app.js`) → ícono de tacho → **Commit changes**.
4. Tocá **Add file → Upload files**. Arrastrá **todo el contenido de la carpeta descomprimida** (incluidas las carpetas `assets` y `.github`). En computadora podés arrastrar las carpetas; en celular, subí los archivos sueltos y repetí para `assets/products`.
5. Abajo tocá **Commit changes**.
> Si no te deja subir `.github`: no es obligatorio, solo evita que la base se "duerma".
> Si `assets` te da problemas: en la web de GitHub, **Add file → Create new file**, escribí `assets/products/x` y subí las fotos desde ahí; o pedime ayuda.
6. **Settings → Pages**: confirmá que esté en **Deploy from a branch** → rama `main` → carpeta `/ (root)`. En 1–2 minutos tu tienda está en la dirección que ya tenías.

## Paso 5 · Usar el panel
- Entrá a `tu-direccion/admin.html` (guardalo en favoritos) con tu email y contraseña.
- **Productos:** agregar, cambiar precio, foto, descripción, ocultar o marcar agotado.
- Dentro de cada producto: **talles, colores y cantidades**. Tocá Guardar en cada fila.
- **Stock:** vista general de todo lo que hay.
- **Pedidos:** cada pedido llega como "Pendiente de confirmación".

### Cómo vender
1. Te llega el pedido por WhatsApp (y queda en **Pedidos**).
2. Revisás que haya stock y pasás el estado a **Confirmado** → el stock se descuenta solo. Si no alcanza, el sistema te avisa y no confirma.
3. Generás el link en Mercado Pago a mano y se lo mandás por WhatsApp. Pasás a **Pendiente de pago** → **Pagado** → **Preparando** → **Entregado / enviado**.
4. Si cancelás un pedido ya confirmado, el stock vuelve solo.

## Antes de publicar, cargá tu stock real
- **Jordan Diamond** viene con talles S–XL y XXL en color "Negro" y cantidad **0** (no inventé cantidades). Cargá las reales, y agregá o borrá colores.
- **Nocta** viene con **1 unidad** rojo XL (hay stock confirmado pero no me dijiste cuántas). Corregila. La foto muestra el conjunto en negro: cambiala por una del rojo cuando la tengas.
- **Tascani** queda como agotado.

## Límites del plan gratuito (verificado en diciembre 2026)
2 proyectos, base de 500 MB, 1 GB de fotos, 5 GB de transferencia al mes. Se pausa tras 1 semana sin actividad (la tarea de `.github` lo evita; GitHub puede desactivarla si el repositorio no tiene cambios en 60 días: entrá a **Actions** y reactivala). Sin copias de seguridad automáticas. Plan Pro: desde USD 25/mes.

## Seguridad
- Las claves de `config.js` son públicas por diseño. La seguridad está en las reglas de la base: solo tu usuario puede modificar productos, stock y pedidos.
- La tienda calcula precios y revisa stock en el servidor, así que nadie puede alterarlos desde el navegador.
- Abrir WhatsApp no envía el pedido: el cliente debe tocar Enviar. Por eso vas a ver pedidos en el panel que nunca llegan por WhatsApp; cancelalos.
