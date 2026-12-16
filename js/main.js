import { fetchFallback, fetchHomeData } from './api.js';
import { renderFatalError, renderHome } from './render.js';
import { isSupabaseConfigured } from './supabase.js';

async function init() {
    let fallbackRendered = false;

    // Primero pinta el contenido local: carga rápida y sitio funcional
    // aunque Supabase no esté configurado o esté pausado.
    try {
        const fallback = await fetchFallback();
        renderHome(fallback);
        fallbackRendered = true;
    } catch (error) {
        console.error('No se pudo cargar data/fallback.json', error);
    }

    if (!isSupabaseConfigured()) {
        if (!fallbackRendered) renderFatalError();
        return;
    }

    // Después intenta el contenido real desde Supabase.
    try {
        const data = await fetchHomeData();
        renderHome(data);
    } catch (error) {
        console.warn('Contenido dinámico no disponible; se mantiene el respaldo local.', error);
        if (!fallbackRendered) renderFatalError();
    }
}

init();
