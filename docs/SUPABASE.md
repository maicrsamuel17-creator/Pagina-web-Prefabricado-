# Supabase: contenido dinámico

El sitio sigue siendo estático y se publica en GitHub Pages. Supabase es la fuente de contenido y las imágenes viven en Supabase Storage.

## Cómo funciona

1. `index.html` solo contiene la estructura y contenedores vacíos.
2. `js/main.js` carga `data/fallback.json` y pinta de inmediato.
3. Después consulta Supabase y, si responde, reemplaza el contenido.
4. Si Supabase no está configurado, falla o se pausa, el visitante sigue viendo el fallback local.

Esto permite editar modelos, precios, promociones, trabajos y contacto sin tocar el HTML.

## 1. Crear el proyecto

1. Crea un proyecto en <https://supabase.com> (plan Free).
2. Espera a que termine de aprovisionarse.

## 2. Ejecutar el esquema

En **SQL Editor**, ejecuta en este orden:

1. `supabase/migrations/20261201000000_schema.sql`
2. `supabase/migrations/20261201000002_admin_columns.sql`
3. `supabase/migrations/20261201000001_rls.sql`
4. `supabase/seed.sql`

Con Supabase CLI también puedes usar `supabase db push` para las migraciones. El seed no se ejecuta automáticamente en un proyecto remoto: pégalo en el SQL Editor.

El seed inserta el contenido actual y usa las imágenes locales del repositorio (`provider = 'external'`). Después puedes subirlas a Storage y actualizar las URLs.

## 3. Crear el usuario administrador

1. Ve a **Authentication > Users > Add user** y crea el usuario con email y contraseña.
2. Copia el UUID del usuario.
3. Ejecuta:

```sql
insert into public.profiles (id, role)
values ('0f0d797d-81c0-4f76-b1d5-9061c851f1ad', 'admin')
on conflict (id) do update set role = 'admin';
```

Comprueba:

```sql
select id, role from public.profiles;
```

Solo los perfiles con `role = 'admin'` pueden escribir.

## 4. Configurar el frontend

En **Project Settings > API** copia:

- **Project URL**
- **anon public key**

Edita `js/config.js`:

```js
export const SUPABASE_URL = 'https://tu-proyecto.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJ...';
```

La `anon key` es pública por diseño. La seguridad real está en RLS. **Nunca** pongas la `service_role` en el frontend ni en el repositorio.

## 5. Gestionar contenido

Puedes usar el panel propio en `/admin/` o el Table Editor de Supabase.

### Panel `/admin`

1. Configura `js/config.js` (paso 4).
2. Entra a `https://tu-sitio/admin/`.
3. Inicia sesión con el usuario al que le asignaste `role = 'admin'`.
4. Desde ahí puedes:
   - Crear, editar, publicar y eliminar modelos.
   - Subir imágenes a Storage, marcar portada y ordenarlas.
   - Gestionar trabajos realizados.
   - Crear promociones con fechas de inicio/fin.
   - Editar teléfono, WhatsApp, correo, hero, textos y footer.

El panel sube imágenes al bucket `site-images` y guarda la URL y el `storage_path` en la base. Límite del panel: 5 MB por imagen.

Si `js/config.js` está vacío, el panel muestra un aviso y no permite iniciar sesión.

El panel se validó con un mock de Auth/REST; después de ejecutar las migraciones conviene probar el CRUD y la subida real de imágenes contra tu proyecto.

### Table Editor

| Tabla | Uso |
|---|---|
| `site_settings` | Una sola fila (`id = true`): marca, teléfono, WhatsApp, hero, textos de contacto y footer. |
| `models` | Casas y cajones. `category` es `casa` o `cajon`. |
| `model_images` | Imágenes de cada modelo; una debe ser `is_cover = true`. |
| `projects` | Trabajos realizados. |
| `promotions` | Promociones con `is_active` y rango de fechas opcional. |

Reglas útiles:

- `is_published = false` oculta un modelo o proyecto del sitio público.
- `is_featured = true` hace que el modelo aparezca en “Nuestros modelos destacados”.
- `sort_order` controla el orden (menor primero).
- `price_label` es el texto exacto que se muestra (`₡600.000`, `Consulte el precio`). `price_crc` es el número para ordenar/filtrar.
- Si `whatsapp_message` está vacío, el sitio genera el mensaje con el nombre del modelo.
- En `promotions`, solo se muestra la promoción activa y vigente.

## 6. Imágenes en Supabase Storage

La migración de RLS crea el bucket público `site-images`:

- Lectura pública.
- Subida, actualización y borrado solo para administradores.

El panel `/admin` hace este flujo automáticamente. Si prefieres hacerlo a mano:

1. **Storage > site-images > Upload file**.
2. Copia la **public URL**.
3. Inserta o actualiza la fila en `model_images`:

```sql
insert into public.model_images (
    model_id, url, alt, is_cover, sort_order, provider, storage_path
) values (
    'UUID-DEL-MODELO',
    'https://tu-proyecto.supabase.co/storage/v1/object/public/site-images/models/casa-42/foto.webp',
    'Casa de 42 metros cuadrados',
    true,
    10,
    'supabase',
    'models/casa-42/foto.webp'
);
```

Para cambiar la portada, primero desmarca la anterior y luego marca la nueva:

```sql
update public.model_images set is_cover = false where model_id = 'UUID';
update public.model_images set is_cover = true where id = 'UUID-DE-LA-IMAGEN';
```

Recomendaciones:

- Sube WebP de ~1600 px y menos de 500 KB.
- No subas el video a Storage si no hace falta; el plan Free tiene 1 GB.
- `provider = 'external'` se usa para las imágenes locales del repositorio.
- `storage_path` permite borrar el archivo de Storage si eliminas la fila.
- `projects`, `promotions` y `site_settings.about_image_storage_path` guardan la ruta del archivo para reemplazarlo o borrarlo desde el panel.

## 7. Seguridad y RLS

Las políticas están en `supabase/migrations/20261201000001_rls.sql`:

- Lectura pública solo de filas publicadas/activas.
- Escritura solo para `authenticated` con `public.is_admin()`.
- `profiles`: cada usuario ve el suyo; los admins gestionan todos.
- Storage: lectura pública del bucket; escritura solo admin.

Para comprobar que la `anon key` no puede escribir, usa la API REST con esa clave e intenta un `POST`; debe devolver `401/403`.

Si el admin inicia sesión pero no ve filas sin publicar, revisa:

```sql
select * from public.profiles where id = auth.uid();
```

## 8. Fallback local

`data/fallback.json` es una copia local del contenido. Se pinta antes de consultar Supabase y es lo que queda si:

- `js/config.js` está vacío.
- Supabase está pausado o inaccesible.
- El CDN de `supabase-js` falla.

Mantenlo sincronizado con los cambios importantes. No lo elimines salvo que aceptes que el sitio quede vacío cuando Supabase falle.

## 9. Despliegue

El sitio se publica en GitHub Pages con la configuración actual: **Deploy from a branch**, rama `main`, carpeta `/`.

- No hay build: los cambios en `js/config.js`, `js/*.js` y `data/fallback.json` se publican al hacer push a `main`.
- El workflow `.github/workflows/static.yml` no es el que publica hoy y falla en “Setup Pages”. No cambies Pages a “GitHub Actions” sin corregir `PAGES_TOKEN`.
- Tras el despliegue, GitHub Pages puede cachear hasta 10 minutos (`Cache-Control: max-age=600`).

## 10. Límites del plan Free

- 500 MB de base de datos.
- 1 GB de Storage.
- 5 GB de egress + 5 GB de egress cacheado.
- 50 MB por archivo.
- El proyecto se pausa tras una semana sin actividad. El fallback local evita que el sitio quede vacío; para producción estable, considera el plan Pro.

## 11. Problemas comunes

| Síntoma | Revisar |
|---|---|
| Solo se ve el contenido de respaldo | `js/config.js`, consola del navegador, URL/key, RLS. |
| `permission denied` al escribir | `profiles.role = 'admin'`, sesión activa, políticas RLS. |
| Imágenes rotas | URL pública, bucket `site-images`, `storage_path`. |
| Orden incorrecto | `sort_order` ascendente. |
| Precio mal formateado | Usa `price_label` para el texto exacto. |
| La promoción no aparece | `is_active`, `starts_at`, `ends_at`. |

## 12. Siguientes pasos opcionales

- Generación estática (Astro o script) para mejorar SEO y vistas previas de WhatsApp.
- Optimización automática de imágenes y `srcset`.
- Pruebas end-to-end del panel contra un proyecto Supabase real.
- Dominio personalizado para el sitio.
