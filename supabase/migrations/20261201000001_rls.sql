-- Row Level Security: lectura pública del contenido publicado,
-- escritura solo para administradores autenticados.

alter table public.site_settings enable row level security;
alter table public.models enable row level security;
alter table public.model_images enable row level security;
alter table public.projects enable row level security;
alter table public.promotions enable row level security;
alter table public.profiles enable row level security;

-- Configuración del sitio.
drop policy if exists "public read settings" on public.site_settings;
create policy "public read settings"
    on public.site_settings for select
    using (true);

drop policy if exists "admin write settings" on public.site_settings;
create policy "admin write settings"
    on public.site_settings for all to authenticated
    using (public.is_admin())
    with check (public.is_admin());

-- Modelos.
drop policy if exists "public read published models" on public.models;
create policy "public read published models"
    on public.models for select
    using (is_published);

drop policy if exists "admin write models" on public.models;
create policy "admin write models"
    on public.models for all to authenticated
    using (public.is_admin())
    with check (public.is_admin());

-- Imágenes: visibles solo si su modelo está publicado.
drop policy if exists "public read published images" on public.model_images;
create policy "public read published images"
    on public.model_images for select
    using (
        exists (
            select 1
            from public.models m
            where m.id = model_images.model_id and m.is_published
        )
    );

drop policy if exists "admin write images" on public.model_images;
create policy "admin write images"
    on public.model_images for all to authenticated
    using (public.is_admin())
    with check (public.is_admin());

-- Trabajos realizados.
drop policy if exists "public read published projects" on public.projects;
create policy "public read published projects"
    on public.projects for select
    using (is_published);

drop policy if exists "admin write projects" on public.projects;
create policy "admin write projects"
    on public.projects for all to authenticated
    using (public.is_admin())
    with check (public.is_admin());

-- Promociones: solo la vigente es pública.
drop policy if exists "public read active promotions" on public.promotions;
create policy "public read active promotions"
    on public.promotions for select
    using (
        is_active
        and (starts_at is null or starts_at <= now())
        and (ends_at is null or ends_at >= now())
    );

drop policy if exists "admin write promotions" on public.promotions;
create policy "admin write promotions"
    on public.promotions for all to authenticated
    using (public.is_admin())
    with check (public.is_admin());

-- Perfiles: cada usuario ve el suyo; los admins ven y gestionan todos.
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile"
    on public.profiles for select to authenticated
    using (id = auth.uid() or public.is_admin());

drop policy if exists "admin manage profiles" on public.profiles;
create policy "admin manage profiles"
    on public.profiles for all to authenticated
    using (public.is_admin())
    with check (public.is_admin());

-- Storage: bucket público para lectura, escritura solo admin.
insert into storage.buckets (id, name, public)
values ('site-images', 'site-images', true)
on conflict (id) do update set public = true;

drop policy if exists "public read site-images" on storage.objects;
create policy "public read site-images"
    on storage.objects for select
    using (bucket_id = 'site-images');

drop policy if exists "admin insert site-images" on storage.objects;
create policy "admin insert site-images"
    on storage.objects for insert to authenticated
    with check (bucket_id = 'site-images' and public.is_admin());

drop policy if exists "admin update site-images" on storage.objects;
create policy "admin update site-images"
    on storage.objects for update to authenticated
    using (bucket_id = 'site-images' and public.is_admin())
    with check (bucket_id = 'site-images' and public.is_admin());

drop policy if exists "admin delete site-images" on storage.objects;
create policy "admin delete site-images"
    on storage.objects for delete to authenticated
    using (bucket_id = 'site-images' and public.is_admin());
