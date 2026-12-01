-- Contenido inicial equivalente al sitio actual.
-- Se puede ejecutar varias veces: no duplica filas.

insert into public.site_settings (
    id, brand_name, phone, whatsapp, email,
    hero_title, hero_subtitle, hero_cta_label, hero_cta_href,
    hero_video_url, hero_poster_url,
    about_title, about_text, about_image_url, about_image_alt,
    contact_title, contact_subtitle, footer_text
) values (
    true,
    'Prefabricado Samuel',
    '6269-4744',
    '50662694744',
    'prefabricadossamuel@gmail.com',
    'Encuentra tu casa ideal',
    'Los mejores planos de casas prefabricadas',
    'Ver planos',
    '#planos',
    'video camion.mp4',
    'imagen de camion 1.jpg',
    'Nuestros planos de casas',
    'Encuentra el diseño ideal para construir tu hogar.',
    'portada.jpeg',
    'Casa prefabricada moderna',
    'Contáctanos',
    'Estamos para ayudarte con tu proyecto.',
    '© Prefabricado Samuel. Todos los derechos reservados.'
)
on conflict (id) do nothing;

insert into public.models (
    slug, name, category, description,
    price_crc, price_label, area_m2, bedrooms, bathrooms,
    is_featured, is_published, sort_order, whatsapp_message
) values
    (
        'casa-42',
        'Casa de 42 metros cuadrados',
        'casa',
        'Descripción de la casa de 42 metros cuadrados.',
        600000,
        '₡600.000',
        42,
        null,
        null,
        true,
        true,
        10,
        'Hola, quiero información sobre la casa de 42 metros.'
    ),
    (
        'casa-45',
        'Casa de 45 metros cuadrados',
        'casa',
        E'Diseño moderno y funcional.\n2 habitaciones, 1 baño, cocina y sala de estar, comedor.',
        750000,
        '₡750.000',
        45,
        2,
        1,
        true,
        true,
        20,
        'Hola, quiero información sobre la casa de 45 metros.'
    ),
    (
        'casa-54',
        'Casa de 54 metros cuadrados',
        'casa',
        'Diseño amplio para tu familia.',
        950000,
        '₡950.000',
        54,
        null,
        null,
        true,
        true,
        30,
        'Hola, quiero información sobre la casa de 54 metros.'
    ),
    (
        'casa-6x4-50',
        'Casa 6X4.50',
        'casa',
        'cuarto, baño, cocina y sala de estar.',
        null,
        'Consulte el precio',
        27,
        1,
        1,
        false,
        true,
        40,
        'Hola, quiero información sobre la casa 6x4.50.'
    ),
    (
        'cajon-6x7-50',
        'Cajón 6×7.50',
        'cajon',
        'Cajón de casa prefabricada sin divisiones internas.',
        750000,
        '₡750.000',
        45,
        null,
        null,
        false,
        true,
        10,
        'Hola, quiero información sobre el cajón 6x7.50.'
    )
on conflict (slug) do nothing;

insert into public.model_images (model_id, url, alt, is_cover, sort_order, provider)
select m.id, v.url, v.alt, v.is_cover, v.sort_order, 'external'
from public.models m
join (
    values
        ('casa-42', 'casa de 42 mts.jpg', 'Casa de 42 metros cuadrados', true, 10),
        ('casa-42', 'diseño.jpg', 'Plano de casa de 42 metros', false, 20),
        ('casa-45', 'Casa 6x7.50 con baño en la cocina.jpg', 'Casa de 45 metros cuadrados', true, 10),
        ('casa-54', 'casa 9x6.jpg', 'Casa de 54 metros cuadrados', true, 10),
        ('casa-6x4-50', 'casa 4.50x6.png', 'Casa 6x4.50', true, 10),
        ('cajon-6x7-50', 'cajon 6x7.50 .jpg', 'Cajón de casa 6x7.50', true, 10)
) as v(slug, url, alt, is_cover, sort_order)
    on v.slug = m.slug
where not exists (
    select 1
    from public.model_images mi
    where mi.model_id = m.id and mi.url = v.url
);

insert into public.projects (title, description, image_url, alt, sort_order, is_published)
select v.title, v.description, v.image_url, v.alt, v.sort_order, true
from (
    values
        ('Tapia con curvas', 'Trabajo realizado', 'tapia con curvas.jpg', 'Tapia con curvas', 10),
        ('Casa prefabricada', 'Proyecto realizado', 'casa 42 mts.jpg', 'Casa de 42 metros', 20),
        ('Entrega de materiales', 'Entrega realizada', 'imagen de camion 1.jpg', 'Entrega de materiales', 30),
        ('Nuestras entregas', 'Trabajo realizado', 'imagen de camion 2.jpg', 'Camión de entregas', 40),
        ('Tapia instalada', 'Proyecto terminado', 'tapia puesta.jpg', 'Tapia instalada', 50)
) as v(title, description, image_url, alt, sort_order)
where not exists (
    select 1 from public.projects p where p.title = v.title
);

insert into public.promotions (
    badge, title, description, image_url, image_alt,
    cta_label, whatsapp_message, is_active
)
select
    'PROMOCIÓN ESPECIAL DICIEMBRE',
    '¡Tenemos una promoción para ti!',
    'Consulta nuestra promoción y descubre cómo podemos ayudarte a construir tu proyecto.',
    'promociones.jpg',
    'Promoción especial',
    'Consultar promoción por WhatsApp',
    'Hola, quiero información sobre la promoción.',
    true
where not exists (
    select 1
    from public.promotions
    where title = '¡Tenemos una promoción para ti!'
);
