import { getSupabase } from './supabase.js';

const MODEL_SELECT = `
    id, slug, name, category, description,
    price_crc, price_label, area_m2, bedrooms, bathrooms,
    is_featured, is_published, sort_order, whatsapp_message,
    model_images (url, alt, is_cover, sort_order)
`;

export async function fetchFallback() {
    const response = await fetch('data/fallback.json', { cache: 'no-cache' });
    if (!response.ok) {
        throw new Error(`No se pudo cargar el contenido local (${response.status})`);
    }
    return response.json();
}

export async function fetchHomeData() {
    const supabase = await getSupabase();
    if (!supabase) {
        throw new Error('Supabase no está configurado en js/config.js');
    }

    const [settings, models, projects, promotion] = await Promise.all([
        supabase
            .from('site_settings')
            .select('*')
            .eq('id', true)
            .maybeSingle(),
        supabase
            .from('models')
            .select(MODEL_SELECT)
            .eq('is_published', true)
            .order('sort_order')
            .order('sort_order', { referencedTable: 'model_images' }),
        supabase
            .from('projects')
            .select('*')
            .eq('is_published', true)
            .order('sort_order'),
        supabase
            .from('promotions')
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()
    ]);

    const firstError = [settings, models, projects, promotion]
        .map((result) => result.error)
        .find(Boolean);

    if (firstError) throw firstError;
    if (!settings.data) throw new Error('Falta configurar la fila de site_settings');

    return {
        settings: settings.data,
        models: models.data ?? [],
        projects: projects.data ?? [],
        promotion: promotion.data ?? null
    };
}
