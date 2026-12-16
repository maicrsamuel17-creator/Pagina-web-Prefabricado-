// Menú móvil: mejora progresiva. Sin este archivo, la navegación sigue visible.
(() => {
    const header = document.querySelector('.site-header');
    const toggle = document.querySelector('.menu-toggle');
    const menu = document.getElementById('menu-principal');

    if (!header || !toggle || !menu) return;

    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';

    const closeMenu = () => {
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Abrir menú');
        menu.classList.remove('is-open');
    };

    toggle.addEventListener('click', () => {
        const open = isOpen();
        toggle.setAttribute('aria-expanded', String(!open));
        toggle.setAttribute('aria-label', open ? 'Abrir menú' : 'Cerrar menú');
        menu.classList.toggle('is-open', !open);
    });

    menu.addEventListener('click', (event) => {
        if (event.target.closest('a')) closeMenu();
    });

    document.addEventListener('click', (event) => {
        if (!isOpen()) return;
        if (!header.contains(event.target) || event.target.closest('.marca')) {
            closeMenu();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && isOpen()) {
            closeMenu();
            toggle.focus();
        }
    });

    window.addEventListener('resize', () => {
        if (window.innerWidth >= 1024) closeMenu();
    });
})();
