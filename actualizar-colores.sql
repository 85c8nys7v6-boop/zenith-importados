-- Correr UNA vez en Supabase > SQL Editor, antes de subir los archivos nuevos.
-- Agrega la foto de cada color. No borra ni cambia datos.
alter table variants add column if not exists image_url text not null default '';
alter table products add column if not exists images jsonb not null default '[]';
