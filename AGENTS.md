# AGENTS.md

Static one-page marketing site for **Prefabricado Samuel** (prefab houses, Costa Rica). HTML/CSS frontend with content and images in Supabase. No package manager, build step, tests, or lint config. Content is in Spanish.

## Layout

- `index.html` — shell only. Sections expose containers/IDs (`#destacados-grid`, `#catalogo-grid`, `#cajones-grid`, `#trabajos-grid`, `#contacto-info`, hero/promo/about IDs); `js/render.js` fills them.
- `js/config.js` — public Supabase URL + anon key. Empty by default; the site then renders the local fallback.
- `js/supabase.js` — lazily imports `supabase-js` from jsDelivr only when configured, so the fallback still works if the CDN fails.
- `js/api.js` — queries `site_settings`, `models` + `model_images`, `projects`, `promotions`.
- `js/render.js` / `js/main.js` — DOM rendering; fallback first, then Supabase.
- `data/fallback.json` — local copy of current content; first paint and outage fallback.
- `supabase/migrations/*.sql` — schema, RLS, Storage bucket and admin columns; `supabase/seed.sql` — current content with local image paths.
- `docs/SUPABASE.md` — setup, content management, Storage, RLS, deploy.
- `admin/` — private panel (Supabase Auth + CRUD + Storage uploads) at `/admin/`; requires `js/config.js` and `profiles.role='admin'`. It is `noindex`.
- `menu.js` — mobile menu only. `style.css` — all styles. `.github/workflows/static.yml` — not the current deploy path (see Verify).

## Editing

- Content lives in Supabase tables, not HTML. Keep `data/fallback.json` in sync; it is what users see if Supabase is unconfigured, paused, or down.
- `models`: `category` is `casa`/`cajon`; `is_featured` feeds destacados; `is_published` hides; `sort_order` controls order. `price_label` is the exact display text (`₡600.000`, `Consulte el precio`); `price_crc` is the numeric value.
- `model_images`: exactly one `is_cover` per model (partial unique index). Uploaded files use `provider='supabase'` + `storage_path`; repo-local images use `provider='external'`.
- `site_settings` is a single row (`id=true`): brand, phone, WhatsApp, email, hero, about, contact and footer texts.
- Content can be managed from `/admin/` (login + CRUD + image uploads) or the Supabase Table Editor. `/admin/` needs `js/config.js` and an authenticated user with `profiles.role='admin'`.
- Admin uploads go to the `site-images` bucket; `model_images.storage_path`, `projects.storage_path`, `promotions.storage_path` and `site_settings.about_image_storage_path` let the panel delete/replace files.
- Run migrations in order: `20261201000000_schema.sql`, `20261201000002_admin_columns.sql`, `20261201000001_rls.sql`, then `supabase/seed.sql`.
- WhatsApp links are built from `site_settings.whatsapp`; `models.whatsapp_message` overrides the generated message.
- `js/config.js` anon key is public. **Never** add `service_role` to the frontend; RLS enforces writes. Admin users need `profiles.role='admin'`.
- Keep section/grid IDs in sync with `js/render.js`. Empty results render `.empty-state`.
- Styles use `:root` tokens; menu breakpoint is 1023px; layout breakpoints are 768px/450px. `--header-height` feeds `scroll-margin-top`.
- Asset filename gotchas still apply to fallback/seed images: spaces, accents, and a trailing space before the extension (`cajon 6x7.50 .jpg`, `diseño.jpg`, `Casa 6x7.50 con baño en la cocina.jpg`). `casa 42 mts.jpg` and `casa de 42 mts.jpg` are distinct files.
- Unused root images: `log central.png`, `encabezado.jpg`, `logos--whatsapp-icon.png`.

## Verify

- No build/lint/tests. Serve over HTTP (ES modules + `fetch`): `python -m http.server 8000`.
- With `js/config.js` empty, expect the fallback: 3 destacados, 4 catalog casas, 1 cajón, 5 projects, 3 contact cards, promo visible, no broken images.
- With Supabase configured, remote content must replace the fallback. Verify RLS with the anon key: published rows only, no writes.
- Admin without config: `/admin/` shows the config hint and disables login. Admin login/tabs/CRUD were tested against a mock Auth+REST server; validate them against the real project before relying on them.
- Mobile nav: button toggles, links/Escape close, no horizontal overflow at 320/390/768/1024px.
- Deploy is a push to `main`; Pages is **legacy branch `main` / root**. The `.github/workflows/static.yml` workflow fails at “Setup Pages” and is not the deploy path; do not switch Pages to “GitHub Actions” without fixing `PAGES_TOKEN`.
- Supabase Free pauses after one week of inactivity; the fallback keeps the page usable, but content updates stop until the project is restored.
