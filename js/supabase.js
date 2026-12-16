import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

// Se carga bajo demanda para que el sitio pueda usar el fallback local
// aunque el CDN o Supabase no estén disponibles.
const SUPABASE_MODULE_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export function isSupabaseConfigured() {
    return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

let clientPromise = null;

export function getSupabase() {
    if (!isSupabaseConfigured()) return Promise.resolve(null);

    if (!clientPromise) {
        clientPromise = import(SUPABASE_MODULE_URL).then(({ createClient }) =>
            createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
        );
    }

    return clientPromise;
}
