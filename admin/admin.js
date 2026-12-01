import { getSupabase, isSupabaseConfigured } from '../js/supabase.js';

const state = {
    supabase: null,
    user: null,
    profile: null,
    tab: 'models',
    models: [],
    projects: [],
    promotions: [],
    settings: {},
    editingModelId: null,
    editingProjectId: null,
    editingPromotionId: null
};

const els = {
    loginView: document.getElementById('login-view'),
    appView: document.getElementById('app-view'),
    loginForm: document.getElementById('login-form'),
    loginError: document.getElementById('login-error'),
    configHint: document.getElementById('config-hint'),
    userEmail: document.getElementById('user-email'),
    panel: document.getElementById('panel'),
    toast: document.getElementById('toast'),
    logout: document.getElementById('logout')
};

const bySort = (a, b) => (a?.sort_order ?? 0) - (b?.sort_order ?? 0);

function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[char]));
}

function valueOf(form, name) {
    return String(form.elements.namedItem(name)?.value ?? '').trim();
}

function isChecked(form, name) {
    return Boolean(form.elements.namedItem(name)?.checked);
}

function fileOf(form, name) {
    return form.elements.namedItem(name)?.files?.[0] ?? null;
}

function emptyToNull(value) {
    const text = String(value ?? '').trim();
    return text || null;
}

function intOrNull(value) {
    const text = String(value ?? '').trim();
    if (!text) return null;
    const number = Number.parseInt(text, 10);
    return Number.isFinite(number) ? number : null;
}

function numberOrNull(value) {
    const text = String(value ?? '').trim();
    if (!text) return null;
    const number = Number(text);
    return Number.isFinite(number) ? number : null;
}

function uuid() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function toDateTimeLocal(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const pad = (number) => String(number).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toIsoOrNull(value) {
    const text = String(value ?? '').trim();
    if (!text) return null;
    const date = new Date(text);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function formatDate(value) {
    if (!value) return 'Sin fecha';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Sin fecha';
    return new Intl.DateTimeFormat('es-CR', {
        dateStyle: 'medium',
        timeStyle: 'short'
    }).format(date);
}

function priceText(model) {
    if (model.price_label) return model.price_label;
    if (model.price_crc == null) return 'Sin precio';
    const amount = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 0 })
        .format(model.price_crc)
        .replace(/\s/g, '.');
    return `₡${amount}`;
}

function imagesOf(model) {
    return [...(model?.model_images ?? [])].sort(bySort);
}

function previewUrl(url) {
    if (!url) return '';
    if (/^(https?:|data:|\/)/i.test(url)) return url;
    return `../${url}`;
}

function nextSort(images) {
    return images.reduce((max, image) => Math.max(max, image.sort_order ?? 0), 0) + 10;
}

function friendlyError(error) {
    if (!error) return 'Error inesperado.';
    if (typeof error === 'string') return error;
    if (error.code === '23505') return 'Ya existe un registro con ese slug único.';
    if (error.code === '42501' || String(error.message).includes('row-level security')) {
        return 'RLS bloqueó la operación. Comprueba que tu perfil tenga role = admin.';
    }
    if (error.message === 'Failed to fetch') return 'No se pudo conectar con Supabase.';
    return error.message || 'Error inesperado.';
}

let toastTimer = null;

function toast(message, type = 'ok') {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.className = type === 'error' ? 'toast toast-error' : 'toast';
    els.toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
        els.toast.hidden = true;
    }, 4500);
}

function showLogin(message = '') {
    if (els.loginView) els.loginView.hidden = false;
    if (els.appView) els.appView.hidden = true;
    if (els.loginError) {
        els.loginError.textContent = message;
        els.loginError.hidden = !message;
    }
    if (els.toast) els.toast.hidden = true;
}

function showApp() {
    if (els.loginView) els.loginView.hidden = true;
    if (els.appView) els.appView.hidden = false;
}

async function init() {
    if (!isSupabaseConfigured()) {
        showLogin();
        if (els.configHint) {
            els.configHint.hidden = false;
            els.configHint.innerHTML = 'Configura <code>js/config.js</code> con la URL y la anon key de Supabase antes de usar el panel.';
        }
        const button = els.loginForm?.querySelector('button[type="submit"]');
        if (button) button.disabled = true;
        return;
    }

    try {
        state.supabase = await getSupabase();
    } catch (error) {
        showLogin('No se pudo cargar el cliente de Supabase: ' + friendlyError(error));
        return;
    }

    if (!state.supabase) {
        showLogin('Supabase no está configurado.');
        return;
    }

    const { data: { session }, error } = await state.supabase.auth.getSession();
    if (error) {
        showLogin('No se pudo recuperar la sesión: ' + friendlyError(error));
        return;
    }

    if (session) {
        await enterApp(session.user);
    } else {
        showLogin();
    }

    state.supabase.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') showLogin();
    });
}

async function enterApp(user) {
    try {
        const { data: profile, error } = await state.supabase
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .maybeSingle();

        if (error) throw error;

        if (profile?.role !== 'admin') {
            await state.supabase.auth.signOut();
            showLogin('Tu usuario no tiene permisos de administrador. Asigna role = admin en public.profiles.');
            return;
        }

        state.user = user;
        state.profile = profile;
        if (els.userEmail) els.userEmail.textContent = user.email || '';
        showApp();
        await loadAll();
    } catch (error) {
        showLogin('No se pudo validar el usuario: ' + friendlyError(error));
    }
}

async function loadAll() {
    if (!state.supabase) return;

    els.panel.innerHTML = '<p class="muted">Cargando contenido…</p>';

    try {
        const [models, projects, promotions, settings] = await Promise.all([
            state.supabase.from('models').select('*, model_images(*)').order('sort_order'),
            state.supabase.from('projects').select('*').order('sort_order'),
            state.supabase.from('promotions').select('*').order('created_at', { ascending: false }),
            state.supabase.from('site_settings').select('*').eq('id', true).maybeSingle()
        ]);

        const error = [models, projects, promotions, settings]
            .map((result) => result.error)
            .find(Boolean);
        if (error) throw error;

        state.models = models.data ?? [];
        state.projects = projects.data ?? [];
        state.promotions = promotions.data ?? [];
        state.settings = settings.data ?? {};

        render();
    } catch (error) {
        els.panel.innerHTML = `<p class="error">No se pudo cargar el contenido: ${esc(friendlyError(error))}</p>`;
    }
}

function render() {
    document.querySelectorAll('[data-tab]').forEach((button) => {
        button.classList.toggle('is-active', button.dataset.tab === state.tab);
    });

    if (state.tab === 'projects') {
        renderProjects();
    } else if (state.tab === 'promotions') {
        renderPromotions();
    } else if (state.tab === 'settings') {
        renderSettings();
    } else {
        renderModels();
    }
}

/* -------------------------------------------------------------------------- */
/* MODELOS                                                                    */
/* -------------------------------------------------------------------------- */

function emptyModel() {
    return {
        id: 'new',
        slug: '',
        name: '',
        category: 'casa',
        description: '',
        price_crc: null,
        price_label: '',
        area_m2: null,
        bedrooms: null,
        bathrooms: null,
        is_featured: false,
        is_published: true,
        sort_order: 0,
        whatsapp_message: '',
        model_images: []
    };
}

function modelRow(model) {
    const isActive = state.editingModelId === model.id;
    const images = imagesOf(model);
    return `
        <article class="list-item ${isActive ? 'is-active' : ''}">
            <div class="list-main">
                <strong>${esc(model.name)}</strong>
                <span class="muted">${esc(model.category)} · ${esc(priceText(model))} · orden ${esc(model.sort_order ?? 0)}</span>
                <div class="badges">
                    <span class="badge ${model.is_published ? '' : 'badge-muted'}">${model.is_published ? 'Publicado' : 'Borrador'}</span>
                    ${model.is_featured ? '<span class="badge badge-gold">Destacado</span>' : ''}
                    <span class="badge badge-muted">${images.length} ${images.length === 1 ? 'imagen' : 'imágenes'}</span>
                </div>
            </div>
            <div class="row-actions">
                <button class="btn btn-small" type="button" data-action="edit-model" data-id="${esc(model.id)}">Editar</button>
                <button class="btn btn-small btn-danger" type="button" data-action="delete-model" data-id="${esc(model.id)}">Eliminar</button>
            </div>
        </article>
    `;
}

function modelEditor(model) {
    const isNew = !model.id || model.id === 'new';
    const images = imagesOf(model);

    return `
        <form class="editor-form" data-form="model">
            <div class="form-head">
                <h3>${isNew ? 'Nuevo modelo' : 'Editar modelo'}</h3>
                <div class="form-actions">
                    <button class="btn btn-ghost" type="button" data-action="cancel-model">Cancelar</button>
                    <button class="btn btn-primary" type="submit">Guardar</button>
                </div>
            </div>

            <div class="form-grid">
                <label>Nombre
                    <input name="name" required value="${esc(model.name)}">
                </label>
                <label>Slug
                    <input name="slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value="${esc(model.slug)}" placeholder="casa-42">
                </label>
                <label>Categoría
                    <select name="category">
                        <option value="casa" ${model.category === 'casa' ? 'selected' : ''}>Casa</option>
                        <option value="cajon" ${model.category === 'cajon' ? 'selected' : ''}>Cajón</option>
                    </select>
                </label>
                <label>Orden
                    <input type="number" name="sort_order" value="${esc(model.sort_order ?? 0)}">
                </label>

                <label class="full">Descripción
                    <textarea name="description" rows="4">${esc(model.description)}</textarea>
                </label>

                <label>Precio (₡)
                    <input type="number" min="0" name="price_crc" value="${esc(model.price_crc ?? '')}">
                </label>
                <label>Texto del precio
                    <input name="price_label" value="${esc(model.price_label)}" placeholder="₡600.000 o Consulte el precio">
                </label>
                <label>Área (m²)
                    <input type="number" min="0" step="0.01" name="area_m2" value="${esc(model.area_m2 ?? '')}">
                </label>
                <label>Habitaciones
                    <input type="number" min="0" name="bedrooms" value="${esc(model.bedrooms ?? '')}">
                </label>
                <label>Baños
                    <input type="number" min="0" name="bathrooms" value="${esc(model.bathrooms ?? '')}">
                </label>
                <label class="full">Mensaje de WhatsApp
                    <input name="whatsapp_message" value="${esc(model.whatsapp_message)}" placeholder="Si se deja vacío, se genera con el nombre del modelo.">
                </label>

                <label class="check">
                    <input type="checkbox" name="is_featured" ${model.is_featured ? 'checked' : ''}>
                    Destacado en inicio
                </label>
                <label class="check">
                    <input type="checkbox" name="is_published" ${model.is_published ? 'checked' : ''}>
                    Publicado
                </label>
            </div>

            <button class="btn btn-primary" type="submit">Guardar</button>
        </form>

        ${isNew
            ? '<p class="muted" style="margin-top:16px">Guarda el modelo para poder subir imágenes.</p>'
            : imagesEditor(model, images)}
    `;
}

function imagesEditor(model, images) {
    return `
        <section class="images-editor">
            <h4>Imágenes</h4>

            ${images.length
                ? `<div class="image-grid">
                    ${images.map((image) => `
                        <figure class="image-card">
                            <img src="${esc(previewUrl(image.url))}" alt="${esc(image.alt)}">
                            <figcaption>
                                ${image.is_cover ? '<span class="badge badge-gold">Portada</span>' : '<span class="muted">Sin portada</span>'}
                                <span>${esc(image.alt || 'Sin descripción')}</span>
                            </figcaption>
                            <div class="image-actions">
                                ${image.is_cover ? '' : `<button class="btn btn-small" type="button" data-action="set-cover" data-id="${esc(image.id)}">Portada</button>`}
                                <button class="btn btn-small btn-danger" type="button" data-action="delete-image" data-id="${esc(image.id)}">Eliminar</button>
                            </div>
                        </figure>
                    `).join('')}
                </div>`
                : '<p class="muted">Todavía no hay imágenes.</p>'}

            <form class="upload-form" data-form="model-image">
                <input type="file" name="image" accept="image/*" required>
                <input name="alt" placeholder="Descripción de la imagen">
                <label class="check">
                    <input type="checkbox" name="cover">
                    Usar como portada
                </label>
                <button class="btn btn-primary" type="submit">Subir imagen</button>
            </form>

            <p class="muted" style="margin:10px 0 0">Máximo 5 MB por imagen. Se guarda en Supabase Storage.</p>
        </section>
    `;
}

function renderModels() {
    const model = state.editingModelId === 'new'
        ? emptyModel()
        : state.models.find((item) => item.id === state.editingModelId);

    els.panel.innerHTML = `
        <div class="panel-head">
            <div>
                <h1>Modelos</h1>
                <p class="muted">Casas y cajones del catálogo.</p>
            </div>
            <button class="btn btn-primary" type="button" data-action="new-model">Nuevo modelo</button>
        </div>

        <div class="admin-grid">
            <div class="admin-list">
                ${state.models.length
                    ? state.models.map(modelRow).join('')
                    : '<p class="empty">No hay modelos todavía.</p>'}
            </div>

            <div class="admin-editor">
                ${state.editingModelId
                    ? (model ? modelEditor(model) : '<p class="error">El modelo ya no existe.</p>')
                    : '<p class="muted">Selecciona un modelo o crea uno nuevo.</p>'}
            </div>
        </div>
    `;
}

async function saveModel(form) {
    const id = state.editingModelId;
    const slug = valueOf(form, 'slug').toLowerCase();
    const name = valueOf(form, 'name');

    if (!name) throw new Error('El nombre es obligatorio.');
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        throw new Error('El slug solo admite minúsculas, números y guiones.');
    }

    const payload = {
        slug,
        name,
        category: valueOf(form, 'category'),
        description: emptyToNull(valueOf(form, 'description')),
        price_crc: intOrNull(valueOf(form, 'price_crc')),
        price_label: emptyToNull(valueOf(form, 'price_label')),
        area_m2: numberOrNull(valueOf(form, 'area_m2')),
        bedrooms: intOrNull(valueOf(form, 'bedrooms')),
        bathrooms: intOrNull(valueOf(form, 'bathrooms')),
        is_featured: isChecked(form, 'is_featured'),
        is_published: isChecked(form, 'is_published'),
        sort_order: intOrNull(valueOf(form, 'sort_order')) ?? 0,
        whatsapp_message: emptyToNull(valueOf(form, 'whatsapp_message'))
    };

    if (id === 'new') {
        const { data, error } = await state.supabase
            .from('models')
            .insert(payload)
            .select('id')
            .single();
        if (error) throw error;
        state.editingModelId = data.id;
        toast('Modelo creado. Ahora puedes subir imágenes.');
    } else {
        const { error } = await state.supabase
            .from('models')
            .update(payload)
            .eq('id', id);
        if (error) throw error;
        toast('Modelo actualizado.');
    }

    await loadAll();
}

async function deleteModel(id) {
    const model = state.models.find((item) => item.id === id);
    if (!model) return;
    if (!window.confirm(`¿Eliminar "${model.name}"? También se eliminarán sus imágenes.`)) return;

    const paths = imagesOf(model)
        .filter((image) => image.provider === 'supabase' && image.storage_path)
        .map((image) => image.storage_path);

    const { error } = await state.supabase.from('models').delete().eq('id', id);
    if (error) throw error;

    for (const path of paths) await removeStorage(path);

    if (state.editingModelId === id) state.editingModelId = null;
    await loadAll();
    toast('Modelo eliminado.');
}

async function setModelCover(imageId) {
    const modelId = state.editingModelId;
    if (!modelId || modelId === 'new') return;

    const { error: clearError } = await state.supabase
        .from('model_images')
        .update({ is_cover: false })
        .eq('model_id', modelId)
        .eq('is_cover', true);
    if (clearError) throw clearError;

    const { error } = await state.supabase
        .from('model_images')
        .update({ is_cover: true })
        .eq('id', imageId);
    if (error) throw error;

    await loadAll();
    toast('Portada actualizada.');
}

async function deleteModelImage(imageId) {
    const model = state.models.find((item) => item.id === state.editingModelId);
    const image = imagesOf(model).find((item) => item.id === imageId);
    if (!model || !image) return;
    if (!window.confirm('¿Eliminar esta imagen?')) return;

    const remaining = imagesOf(model).filter((item) => item.id !== imageId);

    const { error } = await state.supabase.from('model_images').delete().eq('id', imageId);
    if (error) throw error;

    if (image.provider === 'supabase' && image.storage_path) {
        await removeStorage(image.storage_path);
    }

    if (image.is_cover && remaining.length) {
        await state.supabase
            .from('model_images')
            .update({ is_cover: true })
            .eq('id', remaining[0].id);
    }

    await loadAll();
    toast('Imagen eliminada.');
}

async function uploadModelImage(form) {
    const modelId = state.editingModelId;
    if (!modelId || modelId === 'new') throw new Error('Guarda el modelo antes de subir imágenes.');

    const file = fileOf(form, 'image');
    if (!file) throw new Error('Selecciona una imagen.');

    const model = state.models.find((item) => item.id === modelId);
    const images = imagesOf(model);
    const currentCover = images.find((image) => image.is_cover);
    const makeCover = isChecked(form, 'cover') || images.length === 0;

    const uploaded = await uploadImage(file, `models/${modelId}`);

    if (makeCover && currentCover) {
        const { error } = await state.supabase
            .from('model_images')
            .update({ is_cover: false })
            .eq('id', currentCover.id);
        if (error) {
            await removeStorage(uploaded.path);
            throw error;
        }
    }

    const { error } = await state.supabase.from('model_images').insert({
        model_id: modelId,
        url: uploaded.url,
        alt: valueOf(form, 'alt'),
        is_cover: makeCover,
        sort_order: nextSort(images),
        provider: 'supabase',
        storage_path: uploaded.path
    });

    if (error) {
        if (makeCover && currentCover) {
            await state.supabase
                .from('model_images')
                .update({ is_cover: true })
                .eq('id', currentCover.id);
        }
        await removeStorage(uploaded.path);
        throw error;
    }

    form.reset();
    await loadAll();
    toast('Imagen subida.');
}

/* -------------------------------------------------------------------------- */
/* TRABAJOS                                                                   */
/* -------------------------------------------------------------------------- */

function emptyProject() {
    return {
        id: 'new',
        title: '',
        description: '',
        image_url: '',
        alt: '',
        storage_path: null,
        sort_order: 0,
        is_published: true
    };
}

function projectRow(project) {
    return `
        <article class="list-item">
            <div class="list-main">
                <strong>${esc(project.title)}</strong>
                <span class="muted">orden ${esc(project.sort_order ?? 0)}</span>
                <div class="badges">
                    <span class="badge ${project.is_published ? '' : 'badge-muted'}">${project.is_published ? 'Publicado' : 'Borrador'}</span>
                </div>
            </div>
            <div class="row-actions">
                <button class="btn btn-small" type="button" data-action="edit-project" data-id="${esc(project.id)}">Editar</button>
                <button class="btn btn-small btn-danger" type="button" data-action="delete-project" data-id="${esc(project.id)}">Eliminar</button>
            </div>
        </article>
    `;
}

function projectEditor(project) {
    const isNew = !project.id || project.id === 'new';

    return `
        <form class="editor-form" data-form="project">
            <div class="form-head">
                <h3>${isNew ? 'Nuevo trabajo' : 'Editar trabajo'}</h3>
                <div class="form-actions">
                    <button class="btn btn-ghost" type="button" data-action="cancel-project">Cancelar</button>
                    <button class="btn btn-primary" type="submit">Guardar</button>
                </div>
            </div>

            ${project.image_url ? `
                <figure class="current-image">
                    <img src="${esc(previewUrl(project.image_url))}" alt="${esc(project.alt)}">
                </figure>
            ` : ''}

            <div class="form-grid">
                <label>Título
                    <input name="title" required value="${esc(project.title)}">
                </label>
                <label>Orden
                    <input type="number" name="sort_order" value="${esc(project.sort_order ?? 0)}">
                </label>
                <label class="full">Descripción
                    <textarea name="description" rows="3">${esc(project.description)}</textarea>
                </label>
                <label class="full">URL de imagen
                    <input name="image_url" value="${esc(project.image_url)}" placeholder="https://...">
                </label>
                <label class="full">O subir archivo
                    <input type="file" name="image_file" accept="image/*">
                </label>
                <label class="full">Texto alternativo
                    <input name="alt" value="${esc(project.alt)}">
                </label>
                <label class="check">
                    <input type="checkbox" name="is_published" ${project.is_published ? 'checked' : ''}>
                    Publicado
                </label>
            </div>

            <button class="btn btn-primary" type="submit">Guardar</button>
        </form>
    `;
}

function renderProjects() {
    const project = state.editingProjectId === 'new'
        ? emptyProject()
        : state.projects.find((item) => item.id === state.editingProjectId);

    els.panel.innerHTML = `
        <div class="panel-head">
            <div>
                <h1>Trabajos</h1>
                <p class="muted">Proyectos y entregas realizadas.</p>
            </div>
            <button class="btn btn-primary" type="button" data-action="new-project">Nuevo trabajo</button>
        </div>

        <div class="admin-grid">
            <div class="admin-list">
                ${state.projects.length
                    ? state.projects.map(projectRow).join('')
                    : '<p class="empty">No hay trabajos todavía.</p>'}
            </div>

            <div class="admin-editor">
                ${state.editingProjectId
                    ? (project ? projectEditor(project) : '<p class="error">El trabajo ya no existe.</p>')
                    : '<p class="muted">Selecciona un trabajo o crea uno nuevo.</p>'}
            </div>
        </div>
    `;
}

async function saveProject(form) {
    const id = state.editingProjectId;
    const current = id && id !== 'new' ? state.projects.find((item) => item.id === id) : null;
    const title = valueOf(form, 'title');

    if (!title) throw new Error('El título es obligatorio.');

    const file = fileOf(form, 'image_file');
    const uploaded = file ? await uploadImage(file, 'projects') : null;
    const imageUrl = uploaded?.url || valueOf(form, 'image_url');

    if (!imageUrl) throw new Error('Sube una imagen o indica una URL.');

    const keepOldPath = !uploaded && current && imageUrl === current.image_url;
    const storagePath = uploaded?.path ?? (keepOldPath ? current.storage_path : null);

    const payload = {
        title,
        description: emptyToNull(valueOf(form, 'description')),
        image_url: imageUrl,
        alt: emptyToNull(valueOf(form, 'alt')),
        storage_path: storagePath,
        sort_order: intOrNull(valueOf(form, 'sort_order')) ?? 0,
        is_published: isChecked(form, 'is_published')
    };

    try {
        if (id === 'new') {
            const { error } = await state.supabase.from('projects').insert(payload);
            if (error) throw error;
            toast('Trabajo creado.');
        } else {
            const { error } = await state.supabase.from('projects').update(payload).eq('id', id);
            if (error) throw error;
            toast('Trabajo actualizado.');
        }
    } catch (error) {
        if (uploaded) await removeStorage(uploaded.path);
        throw error;
    }

    if (current?.storage_path && current.storage_path !== storagePath) {
        await removeStorage(current.storage_path);
    }

    state.editingProjectId = null;
    await loadAll();
}

async function deleteProject(id) {
    const project = state.projects.find((item) => item.id === id);
    if (!project) return;
    if (!window.confirm(`¿Eliminar "${project.title}"?`)) return;

    const path = project.storage_path;
    const { error } = await state.supabase.from('projects').delete().eq('id', id);
    if (error) throw error;
    if (path) await removeStorage(path);

    if (state.editingProjectId === id) state.editingProjectId = null;
    await loadAll();
    toast('Trabajo eliminado.');
}

/* -------------------------------------------------------------------------- */
/* PROMOCIONES                                                                */
/* -------------------------------------------------------------------------- */

function emptyPromotion() {
    return {
        id: 'new',
        badge: '',
        title: '',
        description: '',
        image_url: '',
        image_alt: '',
        storage_path: null,
        cta_label: '',
        whatsapp_message: '',
        starts_at: null,
        ends_at: null,
        is_active: true
    };
}

function promotionRow(promotion) {
    return `
        <article class="list-item">
            <div class="list-main">
                <strong>${esc(promotion.title)}</strong>
                <span class="muted">${esc(promotion.badge || 'Sin etiqueta')} · ${esc(formatDate(promotion.starts_at))} → ${esc(formatDate(promotion.ends_at))}</span>
                <div class="badges">
                    <span class="badge ${promotion.is_active ? '' : 'badge-muted'}">${promotion.is_active ? 'Activa' : 'Inactiva'}</span>
                </div>
            </div>
            <div class="row-actions">
                <button class="btn btn-small" type="button" data-action="edit-promotion" data-id="${esc(promotion.id)}">Editar</button>
                <button class="btn btn-small btn-danger" type="button" data-action="delete-promotion" data-id="${esc(promotion.id)}">Eliminar</button>
            </div>
        </article>
    `;
}

function promotionEditor(promotion) {
    const isNew = !promotion.id || promotion.id === 'new';

    return `
        <form class="editor-form" data-form="promotion">
            <div class="form-head">
                <h3>${isNew ? 'Nueva promoción' : 'Editar promoción'}</h3>
                <div class="form-actions">
                    <button class="btn btn-ghost" type="button" data-action="cancel-promotion">Cancelar</button>
                    <button class="btn btn-primary" type="submit">Guardar</button>
                </div>
            </div>

            ${promotion.image_url ? `
                <figure class="current-image">
                    <img src="${esc(previewUrl(promotion.image_url))}" alt="${esc(promotion.image_alt)}">
                </figure>
            ` : ''}

            <div class="form-grid">
                <label>Etiqueta
                    <input name="badge" value="${esc(promotion.badge)}" placeholder="PROMOCIÓN ESPECIAL">
                </label>
                <label>Título
                    <input name="title" required value="${esc(promotion.title)}">
                </label>
                <label class="full">Descripción
                    <textarea name="description" rows="3">${esc(promotion.description)}</textarea>
                </label>
                <label class="full">URL de imagen
                    <input name="image_url" value="${esc(promotion.image_url)}">
                </label>
                <label class="full">O subir archivo
                    <input type="file" name="image_file" accept="image/*">
                </label>
                <label>Texto alternativo
                    <input name="image_alt" value="${esc(promotion.image_alt)}">
                </label>
                <label>Texto del botón
                    <input name="cta_label" value="${esc(promotion.cta_label)}">
                </label>
                <label class="full">Mensaje de WhatsApp
                    <input name="whatsapp_message" value="${esc(promotion.whatsapp_message)}">
                </label>
                <label>Inicio
                    <input type="datetime-local" name="starts_at" value="${esc(toDateTimeLocal(promotion.starts_at))}">
                </label>
                <label>Fin
                    <input type="datetime-local" name="ends_at" value="${esc(toDateTimeLocal(promotion.ends_at))}">
                </label>
                <label class="check">
                    <input type="checkbox" name="is_active" ${promotion.is_active ? 'checked' : ''}>
                    Activa
                </label>
            </div>

            <button class="btn btn-primary" type="submit">Guardar</button>
        </form>
    `;
}

function renderPromotions() {
    const promotion = state.editingPromotionId === 'new'
        ? emptyPromotion()
        : state.promotions.find((item) => item.id === state.editingPromotionId);

    els.panel.innerHTML = `
        <div class="panel-head">
            <div>
                <h1>Promociones</h1>
                <p class="muted">Solo la promoción activa y vigente se muestra en el sitio.</p>
            </div>
            <button class="btn btn-primary" type="button" data-action="new-promotion">Nueva promoción</button>
        </div>

        <div class="admin-grid">
            <div class="admin-list">
                ${state.promotions.length
                    ? state.promotions.map(promotionRow).join('')
                    : '<p class="empty">No hay promociones todavía.</p>'}
            </div>

            <div class="admin-editor">
                ${state.editingPromotionId
                    ? (promotion ? promotionEditor(promotion) : '<p class="error">La promoción ya no existe.</p>')
                    : '<p class="muted">Selecciona una promoción o crea una nueva.</p>'}
            </div>
        </div>
    `;
}

async function savePromotion(form) {
    const id = state.editingPromotionId;
    const current = id && id !== 'new' ? state.promotions.find((item) => item.id === id) : null;
    const title = valueOf(form, 'title');

    if (!title) throw new Error('El título es obligatorio.');

    const file = fileOf(form, 'image_file');
    const uploaded = file ? await uploadImage(file, 'promotions') : null;
    const imageUrl = uploaded?.url || valueOf(form, 'image_url');
    const keepOldPath = !uploaded && current && imageUrl === current.image_url;
    const storagePath = uploaded?.path ?? (keepOldPath ? current.storage_path : null);

    const payload = {
        badge: emptyToNull(valueOf(form, 'badge')),
        title,
        description: emptyToNull(valueOf(form, 'description')),
        image_url: emptyToNull(imageUrl),
        image_alt: emptyToNull(valueOf(form, 'image_alt')),
        storage_path: storagePath,
        cta_label: emptyToNull(valueOf(form, 'cta_label')),
        whatsapp_message: emptyToNull(valueOf(form, 'whatsapp_message')),
        starts_at: toIsoOrNull(valueOf(form, 'starts_at')),
        ends_at: toIsoOrNull(valueOf(form, 'ends_at')),
        is_active: isChecked(form, 'is_active')
    };

    try {
        if (id === 'new') {
            const { error } = await state.supabase.from('promotions').insert(payload);
            if (error) throw error;
            toast('Promoción creada.');
        } else {
            const { error } = await state.supabase.from('promotions').update(payload).eq('id', id);
            if (error) throw error;
            toast('Promoción actualizada.');
        }
    } catch (error) {
        if (uploaded) await removeStorage(uploaded.path);
        throw error;
    }

    if (current?.storage_path && current.storage_path !== storagePath) {
        await removeStorage(current.storage_path);
    }

    state.editingPromotionId = null;
    await loadAll();
}

async function deletePromotion(id) {
    const promotion = state.promotions.find((item) => item.id === id);
    if (!promotion) return;
    if (!window.confirm(`¿Eliminar "${promotion.title}"?`)) return;

    const path = promotion.storage_path;
    const { error } = await state.supabase.from('promotions').delete().eq('id', id);
    if (error) throw error;
    if (path) await removeStorage(path);

    if (state.editingPromotionId === id) state.editingPromotionId = null;
    await loadAll();
    toast('Promoción eliminada.');
}

/* -------------------------------------------------------------------------- */
/* AJUSTES                                                                    */
/* -------------------------------------------------------------------------- */

function renderSettings() {
    const settings = state.settings ?? {};

    els.panel.innerHTML = `
        <div class="panel-head">
            <div>
                <h1>Ajustes</h1>
                <p class="muted">Datos de contacto, hero y textos generales.</p>
            </div>
        </div>

        <div class="admin-editor">
            <form class="editor-form" data-form="settings">
                <div class="form-grid">
                    <label>Marca
                        <input name="brand_name" required value="${esc(settings.brand_name)}">
                    </label>
                    <label>Teléfono visible
                        <input name="phone" value="${esc(settings.phone)}" placeholder="6269-4744">
                    </label>
                    <label>WhatsApp
                        <input name="whatsapp" value="${esc(settings.whatsapp)}" placeholder="50662694744">
                    </label>
                    <label>Correo
                        <input type="email" name="email" value="${esc(settings.email)}">
                    </label>
                    <label class="full">Facebook
                        <input name="facebook_url" value="${esc(settings.facebook_url)}" placeholder="https://facebook.com/...">
                    </label>

                    <label class="full">Título del hero
                        <input name="hero_title" value="${esc(settings.hero_title)}">
                    </label>
                    <label class="full">Subtítulo del hero
                        <input name="hero_subtitle" value="${esc(settings.hero_subtitle)}">
                    </label>
                    <label>Texto del botón
                        <input name="hero_cta_label" value="${esc(settings.hero_cta_label)}">
                    </label>
                    <label>Enlace del botón
                        <input name="hero_cta_href" value="${esc(settings.hero_cta_href)}">
                    </label>
                    <label class="full">Video del hero (URL)
                        <input name="hero_video_url" value="${esc(settings.hero_video_url)}">
                    </label>
                    <label class="full">Póster del video (URL)
                        <input name="hero_poster_url" value="${esc(settings.hero_poster_url)}">
                    </label>

                    <label class="full">Título de presentación
                        <input name="about_title" value="${esc(settings.about_title)}">
                    </label>
                    <label class="full">Texto de presentación
                        <textarea name="about_text" rows="2">${esc(settings.about_text)}</textarea>
                    </label>
                    <label class="full">URL de imagen de presentación
                        <input name="about_image_url" value="${esc(settings.about_image_url)}">
                    </label>
                    <label class="full">O subir imagen de presentación
                        <input type="file" name="about_image_file" accept="image/*">
                    </label>
                    <label>Texto alternativo de la imagen
                        <input name="about_image_alt" value="${esc(settings.about_image_alt)}">
                    </label>

                    <label>Título de contacto
                        <input name="contact_title" value="${esc(settings.contact_title)}">
                    </label>
                    <label>Subtítulo de contacto
                        <input name="contact_subtitle" value="${esc(settings.contact_subtitle)}">
                    </label>
                    <label class="full">Texto del footer
                        <input name="footer_text" value="${esc(settings.footer_text)}">
                    </label>
                </div>

                <button class="btn btn-primary" type="submit">Guardar ajustes</button>
            </form>
        </div>
    `;
}

async function saveSettings(form) {
    const current = state.settings ?? {};
    const file = fileOf(form, 'about_image_file');
    const uploaded = file ? await uploadImage(file, 'settings') : null;
    const imageUrl = uploaded?.url || valueOf(form, 'about_image_url');
    const keepOldPath = !uploaded && imageUrl === current.about_image_url;
    const aboutPath = uploaded?.path ?? (keepOldPath ? current.about_image_storage_path : null);

    const payload = {
        brand_name: valueOf(form, 'brand_name') || 'Prefabricado Samuel',
        phone: valueOf(form, 'phone'),
        whatsapp: valueOf(form, 'whatsapp'),
        email: emptyToNull(valueOf(form, 'email')),
        facebook_url: emptyToNull(valueOf(form, 'facebook_url')),
        hero_title: emptyToNull(valueOf(form, 'hero_title')),
        hero_subtitle: emptyToNull(valueOf(form, 'hero_subtitle')),
        hero_cta_label: emptyToNull(valueOf(form, 'hero_cta_label')),
        hero_cta_href: emptyToNull(valueOf(form, 'hero_cta_href')),
        hero_video_url: emptyToNull(valueOf(form, 'hero_video_url')),
        hero_poster_url: emptyToNull(valueOf(form, 'hero_poster_url')),
        about_title: emptyToNull(valueOf(form, 'about_title')),
        about_text: emptyToNull(valueOf(form, 'about_text')),
        about_image_url: emptyToNull(imageUrl),
        about_image_alt: emptyToNull(valueOf(form, 'about_image_alt')),
        about_image_storage_path: aboutPath,
        contact_title: emptyToNull(valueOf(form, 'contact_title')),
        contact_subtitle: emptyToNull(valueOf(form, 'contact_subtitle')),
        footer_text: emptyToNull(valueOf(form, 'footer_text'))
    };

    try {
        const { error } = await state.supabase
            .from('site_settings')
            .upsert({ id: true, ...payload }, { onConflict: 'id' });
        if (error) throw error;
    } catch (error) {
        if (uploaded) await removeStorage(uploaded.path);
        throw error;
    }

    if (current.about_image_storage_path && current.about_image_storage_path !== aboutPath) {
        await removeStorage(current.about_image_storage_path);
    }

    await loadAll();
    toast('Ajustes guardados.');
}

/* -------------------------------------------------------------------------- */
/* ACCIONES Y EVENTOS                                                         */
/* -------------------------------------------------------------------------- */

async function runAction(action, id) {
    if (action === 'new-model') {
        state.editingModelId = 'new';
        render();
    } else if (action === 'edit-model') {
        state.editingModelId = id;
        render();
    } else if (action === 'cancel-model') {
        state.editingModelId = null;
        render();
    } else if (action === 'delete-model') {
        await deleteModel(id);
    } else if (action === 'set-cover') {
        await setModelCover(id);
    } else if (action === 'delete-image') {
        await deleteModelImage(id);
    } else if (action === 'new-project') {
        state.editingProjectId = 'new';
        render();
    } else if (action === 'edit-project') {
        state.editingProjectId = id;
        render();
    } else if (action === 'cancel-project') {
        state.editingProjectId = null;
        render();
    } else if (action === 'delete-project') {
        await deleteProject(id);
    } else if (action === 'new-promotion') {
        state.editingPromotionId = 'new';
        render();
    } else if (action === 'edit-promotion') {
        state.editingPromotionId = id;
        render();
    } else if (action === 'cancel-promotion') {
        state.editingPromotionId = null;
        render();
    } else if (action === 'delete-promotion') {
        await deletePromotion(id);
    }
}

function formRunner(kind) {
    return {
        model: saveModel,
        'model-image': uploadModelImage,
        project: saveProject,
        promotion: savePromotion,
        settings: saveSettings
    }[kind];
}

const panel = els.panel;

if (panel) {
    panel.addEventListener('click', (event) => {
        const trigger = event.target.closest('[data-action]');
        if (!trigger) return;
        runAction(trigger.dataset.action, trigger.dataset.id)
            .catch((error) => toast(friendlyError(error), 'error'));
    });

    panel.addEventListener('submit', (event) => {
        const form = event.target.closest('form[data-form]');
        if (!form) return;
        event.preventDefault();

        const runner = formRunner(form.dataset.form);
        if (!runner) return;

        const button = form.querySelector('button[type="submit"]');
        if (button) button.disabled = true;

        runner(form)
            .catch((error) => toast(friendlyError(error), 'error'))
            .finally(() => {
                if (button) button.disabled = false;
            });
    });
}

const tabs = document.querySelector('.admin-tabs');
if (tabs) {
    tabs.addEventListener('click', (event) => {
        const button = event.target.closest('[data-tab]');
        if (!button) return;
        state.tab = button.dataset.tab;
        render();
    });
}

if (els.loginForm) {
    els.loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!state.supabase) return;

        const button = els.loginForm.querySelector('button[type="submit"]');
        if (button) button.disabled = true;
        if (els.loginError) els.loginError.hidden = true;

        try {
            const email = valueOf(els.loginForm, 'email');
            const password = String(els.loginForm.elements.namedItem('password')?.value ?? '');
            const { data, error } = await state.supabase.auth.signInWithPassword({ email, password });
            if (error) throw error;

            await enterApp(data.user);
            els.loginForm.reset();
        } catch (error) {
            showLogin(friendlyError(error));
        } finally {
            if (button) button.disabled = false;
        }
    });
}

if (els.logout) {
    els.logout.addEventListener('click', async () => {
        if (!state.supabase) return;
        await state.supabase.auth.signOut();
        showLogin();
    });
}

async function uploadImage(file, folder) {
    if (!file.type.startsWith('image/')) {
        throw new Error('El archivo debe ser una imagen.');
    }
    if (file.size > 5 * 1024 * 1024) {
        throw new Error('La imagen supera los 5 MB.');
    }

    const byType = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/gif': 'gif',
        'image/avif': 'avif'
    };
    const extension = byType[file.type]
        || (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
        || 'jpg';
    const path = `${folder}/${uuid()}.${extension}`;

    const { error } = await state.supabase.storage
        .from('site-images')
        .upload(path, file, {
            cacheControl: '31536000',
            upsert: false,
            contentType: file.type
        });
    if (error) throw error;

    const { data } = state.supabase.storage
        .from('site-images')
        .getPublicUrl(path);

    return { url: data.publicUrl, path };
}

async function removeStorage(path) {
    if (!path) return;
    const { error } = await state.supabase.storage
        .from('site-images')
        .remove([path]);
    if (error) {
        console.warn('No se pudo borrar el archivo de Storage:', path, error);
    }
}

init().catch((error) => {
    showLogin('No se pudo iniciar el panel: ' + friendlyError(error));
});
