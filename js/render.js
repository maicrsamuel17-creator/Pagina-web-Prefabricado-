const bySort = (a, b) => (a?.sort_order ?? 0) - (b?.sort_order ?? 0);

function create(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined && content !== null) node.textContent = String(content);
    return node;
}

function image(src, alt, className) {
    const img = document.createElement('img');
    img.src = src;
    img.alt = alt || '';
    if (className) img.className = className;
    img.loading = 'lazy';
    img.decoding = 'async';
    return img;
}

function empty(message) {
    return create('p', 'empty-state', message);
}

function setText(id, value, fallback = '') {
    const node = document.getElementById(id);
    if (!node) return;
    node.textContent = value == null || value === '' ? fallback : String(value);
}

function setHref(id, href) {
    const node = document.getElementById(id);
    if (node && href) node.setAttribute('href', href);
}

function sortedImages(model) {
    return [...(model.model_images ?? [])].sort(bySort);
}

function coverImage(model) {
    const images = sortedImages(model);
    return images.find((item) => item.is_cover) ?? images[0] ?? null;
}

function additionalImages(model) {
    const cover = coverImage(model);
    return sortedImages(model).filter((item) => item !== cover);
}

function appendDescription(parent, description, className) {
    const lines = String(description ?? '')
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean);

    for (const line of lines) {
        parent.appendChild(create('p', className, line));
    }
}

function priceLabel(model) {
    if (model.price_label) return model.price_label;
    if (model.price_crc == null) return 'Consulte el precio';

    const amount = Number(model.price_crc);
    if (!Number.isFinite(amount)) return 'Consulte el precio';

    const formatted = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 0 })
        .format(amount)
        .replace(/\s/g, '.');

    return `₡${formatted}`;
}

function specs(model) {
    const parts = [];

    const area = Number(model.area_m2);
    if (Number.isFinite(area) && area > 0) {
        parts.push(`${new Intl.NumberFormat('es-CR', { maximumFractionDigits: 2 }).format(area)} m²`);
    }

    const bedrooms = Number(model.bedrooms);
    if (model.bedrooms != null && Number.isFinite(bedrooms)) {
        parts.push(`${bedrooms} ${bedrooms === 1 ? 'habitación' : 'habitaciones'}`);
    }

    const bathrooms = Number(model.bathrooms);
    if (model.bathrooms != null && Number.isFinite(bathrooms)) {
        parts.push(`${bathrooms} ${bathrooms === 1 ? 'baño' : 'baños'}`);
    }

    return parts;
}

function whatsappNumber(settings) {
    return String(settings?.whatsapp ?? '').replace(/\D/g, '');
}

function whatsappUrl(settings, message) {
    const number = whatsappNumber(settings);
    if (!number) return '#contacto';
    const suffix = message ? `?text=${encodeURIComponent(message)}` : '';
    return `https://wa.me/${number}${suffix}`;
}

function modelMessage(model) {
    return model.whatsapp_message || `Hola, quiero información sobre ${model.name}.`;
}

function whatsappButton(settings, message) {
    const link = create('a', null, 'Consultar por WhatsApp');
    link.href = whatsappUrl(settings, message);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
}

function renderChrome(settings) {
    const brand = settings.brand_name || 'Prefabricado Samuel';

    document.title = `${brand} | Casas prefabricadas`;

    const brandText = document.querySelector('.marca span');
    if (brandText) brandText.textContent = brand;

    const logo = document.querySelector('.logo-image');
    if (logo) logo.alt = brand;

    const footer = document.getElementById('footer-text');
    if (footer) {
        footer.textContent = settings.footer_text
            || `© ${brand}. Todos los derechos reservados.`;
    }

    setText('hero-title', settings.hero_title, 'Encuentra tu casa ideal');
    setText('hero-subtitle', settings.hero_subtitle, 'Los mejores planos de casas prefabricadas');
    setText('hero-cta', settings.hero_cta_label, 'Ver planos');
    setHref('hero-cta', settings.hero_cta_href || '#planos');

    const video = document.getElementById('hero-video');
    if (video) {
        if (settings.hero_video_url) {
            video.src = settings.hero_video_url;
            if (settings.hero_poster_url) video.poster = settings.hero_poster_url;
            video.hidden = false;
            video.load();
        } else {
            video.hidden = true;
        }
    }

    setText('about-title', settings.about_title, 'Nuestros planos de casas');
    setText('about-text', settings.about_text, '');

    const aboutImage = document.getElementById('about-image');
    if (aboutImage) {
        if (settings.about_image_url) {
            aboutImage.src = settings.about_image_url;
            aboutImage.alt = settings.about_image_alt || '';
            aboutImage.hidden = false;
        } else {
            aboutImage.hidden = true;
        }
    }

    setText('contact-title', settings.contact_title, 'Contáctanos');
    setText('contact-subtitle', settings.contact_subtitle, '');

    const float = document.getElementById('whatsapp-float');
    if (float) {
        const number = whatsappNumber(settings);
        if (number) {
            float.href = `https://wa.me/${number}`;
            float.hidden = false;
        } else {
            float.hidden = true;
        }
    }
}

function renderDestacados(models, settings) {
    const grid = document.getElementById('destacados-grid');
    if (!grid) return;

    grid.replaceChildren();
    const items = models.filter((model) => model.is_featured).sort(bySort);

    if (!items.length) {
        grid.appendChild(empty('Próximamente tendremos nuevos modelos.'));
        return;
    }

    for (const model of items) {
        const card = create('div', 'destacado-card');
        const cover = coverImage(model);

        if (cover?.url) card.appendChild(image(cover.url, cover.alt || model.name));
        card.appendChild(create('h3', null, model.name));
        card.appendChild(create('p', 'precio', priceLabel(model)));
        appendDescription(card, model.description, 'descripcion');
        card.appendChild(whatsappButton(settings, modelMessage(model)));

        grid.appendChild(card);
    }
}

function renderCatalogo(models, settings) {
    const grid = document.getElementById('catalogo-grid');
    if (!grid) return;

    grid.replaceChildren();
    const items = models.filter((model) => model.category === 'casa').sort(bySort);

    if (!items.length) {
        grid.appendChild(empty('Próximamente tendremos nuevos planos.'));
        return;
    }

    for (const model of items) {
        const card = create('div', 'plano-card');
        if (model.slug) card.id = model.slug;

        const cover = coverImage(model);
        if (cover?.url) card.appendChild(image(cover.url, cover.alt || model.name));

        card.appendChild(create('h3', null, model.name));
        appendDescription(card, model.description, null);

        const features = specs(model);
        if (features.length) card.appendChild(create('p', 'model-specs', features.join(' · ')));

        card.appendChild(create('p', 'precio', priceLabel(model)));

        for (const extra of additionalImages(model)) {
            if (extra.url) {
                card.appendChild(image(extra.url, extra.alt || `Plano de ${model.name}`, 'plano-extra'));
            }
        }

        card.appendChild(whatsappButton(settings, modelMessage(model)));
        grid.appendChild(card);
    }
}

function renderCajones(models, settings) {
    const grid = document.getElementById('cajones-grid');
    if (!grid) return;

    grid.replaceChildren();
    const items = models.filter((model) => model.category === 'cajon').sort(bySort);

    if (!items.length) {
        grid.appendChild(empty('Próximamente tendremos nuevos cajones.'));
        return;
    }

    for (const model of items) {
        const card = create('div', 'cajon-card');
        const cover = coverImage(model);

        if (cover?.url) card.appendChild(image(cover.url, cover.alt || model.name));
        card.appendChild(create('h3', null, model.name));
        appendDescription(card, model.description, null);

        const features = specs(model);
        if (features.length) card.appendChild(create('p', 'model-specs', features.join(' · ')));

        card.appendChild(create('p', 'precio', priceLabel(model)));
        card.appendChild(whatsappButton(settings, modelMessage(model)));

        grid.appendChild(card);
    }
}

function renderProjects(projects) {
    const grid = document.getElementById('trabajos-grid');
    if (!grid) return;

    grid.replaceChildren();

    if (!projects.length) {
        grid.appendChild(empty('Próximamente publicaremos nuevos trabajos.'));
        return;
    }

    for (const project of [...projects].sort(bySort)) {
        const card = create('div', 'trabajo-card');

        if (project.image_url) {
            card.appendChild(image(project.image_url, project.alt || project.title));
        }

        card.appendChild(create('h3', null, project.title));
        if (project.description) card.appendChild(create('p', null, project.description));

        grid.appendChild(card);
    }
}

function renderPromotion(promo, settings) {
    const section = document.getElementById('promociones');
    if (!section) return;

    if (!promo) {
        section.hidden = true;
        return;
    }

    section.hidden = false;
    setText('promo-badge', promo.badge, '');
    setText('promo-title', promo.title, 'Promoción especial');
    setText('promo-text', promo.description, '');

    const promoImage = document.getElementById('promo-image');
    if (promoImage) {
        if (promo.image_url) {
            promoImage.src = promo.image_url;
            promoImage.alt = promo.image_alt || promo.title || '';
            promoImage.hidden = false;
        } else {
            promoImage.hidden = true;
        }
    }

    const cta = document.getElementById('promo-cta');
    if (cta) {
        cta.textContent = promo.cta_label || 'Consultar promoción por WhatsApp';
        cta.href = whatsappUrl(
            settings,
            promo.whatsapp_message || `Hola, quiero información sobre ${promo.title}.`
        );
    }
}

function contactCard(title, text, linkLabel, href, external) {
    const card = create('div', 'contacto-card');
    card.appendChild(create('h3', null, title));
    card.appendChild(create('p', null, text));

    const link = create('a', null, linkLabel);
    link.href = href;
    if (external) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
    }
    card.appendChild(link);

    return card;
}

function renderContact(settings) {
    const grid = document.getElementById('contacto-info');
    if (!grid) return;

    grid.replaceChildren();
    const number = whatsappNumber(settings);

    if (settings.phone) {
        const tel = number ? `tel:+${number}` : `tel:${String(settings.phone).replace(/[^\d+]/g, '')}`;
        grid.appendChild(contactCard('Teléfono', settings.phone, 'Llamar ahora', tel, false));
    }

    if (number) {
        grid.appendChild(contactCard(
            'WhatsApp',
            'Escríbenos directamente.',
            'Enviar mensaje',
            `https://wa.me/${number}`,
            true
        ));
    }

    if (settings.email) {
        grid.appendChild(contactCard(
            'Correo electrónico',
            'Escríbenos a nuestro correo oficial.',
            'Enviar mensaje',
            `mailto:${settings.email}`,
            false
        ));
    }

    if (settings.facebook_url) {
        grid.appendChild(contactCard(
            'Facebook',
            'Síguenos en Facebook.',
            'Ver página',
            settings.facebook_url,
            true
        ));
    }

    if (!grid.children.length) {
        grid.appendChild(empty('Escríbenos por WhatsApp para más información.'));
    }
}

export function renderHome(data) {
    const settings = data.settings ?? {};
    const models = data.models ?? [];
    const projects = data.projects ?? [];

    renderChrome(settings);
    renderDestacados(models, settings);
    renderCatalogo(models, settings);
    renderCajones(models, settings);
    renderProjects(projects);
    renderPromotion(data.promotion ?? null, settings);
    renderContact(settings);
}

export function renderFatalError() {
    for (const id of ['destacados-grid', 'catalogo-grid', 'cajones-grid', 'trabajos-grid', 'contacto-info']) {
        const grid = document.getElementById(id);
        if (grid) {
            grid.replaceChildren(empty('No se pudo cargar el contenido. Escríbenos por WhatsApp.'));
        }
    }
}
