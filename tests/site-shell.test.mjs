import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../style.css', import.meta.url), 'utf8');

test('la página incluye todos los contenedores que render.js actualiza', () => {
    for (const id of [
        'hero-video',
        'destacados-grid',
        'catalogo-grid',
        'cajones-grid',
        'trabajos-grid'
    ]) {
        assert.match(html, new RegExp(`id=["']${id}["']`), `Falta el contenedor #${id}`);
    }
});

test('el video queda detrás del contenido y confinado al hero', () => {
    const heroStyles = css.match(/\.hero\s*\{([^}]*)\}/)?.[1] ?? '';
    const videoStyles = css.match(/\.hero-video\s*\{([^}]*)\}/)?.[1] ?? '';
    assert.match(heroStyles, /position\s*:\s*relative\s*;/);
    assert.match(heroStyles, /isolation\s*:\s*isolate\s*;/);
    assert.match(videoStyles, /z-index\s*:\s*-1\s*;/);
    assert.match(videoStyles, /pointer-events\s*:\s*none\s*;/);
});
