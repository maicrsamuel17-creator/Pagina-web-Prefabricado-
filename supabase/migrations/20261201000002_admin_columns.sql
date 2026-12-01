-- Columnas usadas por el panel /admin para borrar archivos de Storage
-- y reemplazar imágenes sin dejar huérfanos.

alter table public.projects
    add column if not exists storage_path text;

alter table public.promotions
    add column if not exists storage_path text;

alter table public.site_settings
    add column if not exists about_image_storage_path text;
