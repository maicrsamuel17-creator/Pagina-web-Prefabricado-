-- Esquema de contenido para Prefabricado Samuel.
-- Ejecutar en Supabase > SQL Editor (o con `supabase db push`).

create extension if not exists pgcrypto;

-- Configuración global del sitio: una sola fila.
create table if not exists public.site_settings (
    id boolean primary key default true check (id),
    brand_name text not null default 'Prefabricado Samuel',
    phone text not null default '',
    whatsapp text not null default '',
    email text,
    facebook_url text,
    hero_title text,
    hero_subtitle text,
    hero_cta_label text,
    hero_cta_href text default '#planos',
    hero_video_url text,
    hero_poster_url text,
    about_title text,
    about_text text,
    about_image_url text,
    about_image_alt text,
    about_image_storage_path text,
    contact_title text,
    contact_subtitle text,
    footer_text text,
    updated_at timestamptz not null default now()
);

-- Casas y cajones.
create table if not exists public.models (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique,
    name text not null,
    category text not null check (category in ('casa', 'cajon')),
    description text,
    price_crc integer check (price_crc is null or price_crc >= 0),
    price_label text,
    area_m2 numeric(6, 2),
    bedrooms smallint check (bedrooms is null or bedrooms >= 0),
    bathrooms smallint check (bathrooms is null or bathrooms >= 0),
    is_featured boolean not null default false,
    is_published boolean not null default true,
    sort_order integer not null default 0,
    whatsapp_message text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Imágenes de cada modelo. La URL puede ser de Storage o de un asset local.
create table if not exists public.model_images (
    id uuid primary key default gen_random_uuid(),
    model_id uuid not null references public.models(id) on delete cascade,
    url text not null,
    alt text not null default '',
    is_cover boolean not null default false,
    sort_order integer not null default 0,
    provider text not null default 'supabase' check (provider in ('supabase', 'external')),
    storage_path text,
    created_at timestamptz not null default now()
);

create unique index if not exists model_images_one_cover
    on public.model_images (model_id) where is_cover;

create index if not exists model_images_model_order
    on public.model_images (model_id, sort_order);

-- Trabajos realizados.
create table if not exists public.projects (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    description text,
    image_url text not null,
    alt text,
    storage_path text,
    sort_order integer not null default 0,
    is_published boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Promociones.
create table if not exists public.promotions (
    id uuid primary key default gen_random_uuid(),
    badge text,
    title text not null,
    description text,
    image_url text,
    image_alt text,
    storage_path text,
    cta_label text,
    whatsapp_message text,
    starts_at timestamptz,
    ends_at timestamptz,
    is_active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Perfiles de administración.
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    role text not null default 'editor' check (role in ('admin', 'editor')),
    created_at timestamptz not null default now()
);

-- Mantiene updated_at al día.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at
    before update on public.site_settings
    for each row execute function public.set_updated_at();

drop trigger if exists models_set_updated_at on public.models;
create trigger models_set_updated_at
    before update on public.models
    for each row execute function public.set_updated_at();

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
    before update on public.projects
    for each row execute function public.set_updated_at();

drop trigger if exists promotions_set_updated_at on public.promotions;
create trigger promotions_set_updated_at
    before update on public.promotions
    for each row execute function public.set_updated_at();

-- Crea el perfil cuando se registra un usuario en Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.profiles (id) values (new.id)
    on conflict (id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- Perfiles para usuarios que ya existían antes de este esquema.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- Comprueba si el usuario autenticado es administrador.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1
        from public.profiles
        where id = auth.uid() and role = 'admin'
    );
$$;
