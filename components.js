// --- GLOBAL COMPONENTS: Nav + Footer ---
// Edit this file to update nav/footer across ALL pages simultaneously.

(function () {

    const CV_PATH = 'cv/Meraj_Hossain_Promit_CV.pdf';

    function getActivePage() {
        const path = window.location.pathname;
        if (/\/blog\//.test(path))         return 'blog';
        if (/\/drone\//.test(path))        return 'projects';
        if (/\/port\//.test(path))         return 'projects';
        if (/\/about\.html/.test(path))    return 'about';
        if (/\/projects\.html/.test(path)) return 'projects';
        if (/\/blog\.html/.test(path))     return 'blog';
        if (/\/books\.html/.test(path))    return 'books';
        if (/\/contact\.html/.test(path))  return 'contact';
        return 'home';
    }

    function navLink(href, label, active, key) {
        const cls = active === key ? 'active' : '';
        return `<a href="${href}" class="${cls}">${label}</a>`;
    }

    function injectNav() {
        const placeholder = document.getElementById('nav-placeholder');
        if (!placeholder) return;

        const active = getActivePage();
        const sub = /\/(blog|drone|port)\//.test(window.location.pathname) ? '../' : '';

        const links = [
            ['index.html#about',        'About',        'about'],
            ['index.html#news',         'News',         'news'],
            ['index.html#publications', 'Publications', 'publications'],
            ['index.html#experience',   'Experience',   'experience'],
            ['index.html#projects',     'Projects',     'projects'],
            ['index.html#contact',      'Contact',      'contact'],
        ];

        // On the home page, jump within the page; elsewhere, go to the home page section.
        const resolve = (href) => active === 'home' ? href.replace('index.html', '') : sub + href;

        const desktop = links
            .map(([href, label, key]) => navLink(resolve(href), label, active, key))
            .join('\n                ');

        const mobile = links
            .map(([href, label, key]) => navLink(resolve(href), label, active, key))
            .join('\n            ');

        const nav = `
    <header id="navbar">
        <div class="nav-inner">
            <a href="${sub}index.html" class="nav-brand">Meraj&nbsp;Hossain&nbsp;Promit</a>
            <nav class="nav-links">
                ${desktop}
                <a href="${sub}${CV_PATH}" target="_blank" rel="noopener" class="link-chip"><i class="fas fa-file-lines"></i> CV</a>
            </nav>
            <button class="nav-toggle" id="mobile-menu-btn" aria-label="Menu"><i class="fas fa-bars"></i></button>
        </div>
        <div id="mobile-menu">
            ${mobile}
            <a href="${sub}${CV_PATH}" target="_blank" rel="noopener">CV (PDF)</a>
        </div>
    </header>`;

        placeholder.outerHTML = nav;
        initMobileMenu();
    }

    function initThemeToggle() {
        const root = document.documentElement;
        const btn  = document.getElementById('theme-toggle');
        if (!btn) return;
        const icon = btn.querySelector('i');

        function current() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
        function syncIcon() { if (icon) icon.className = current() === 'dark' ? 'fas fa-sun' : 'fas fa-moon'; }

        syncIcon();
        btn.addEventListener('click', function () {
            const next = current() === 'dark' ? 'light' : 'dark';
            root.setAttribute('data-theme', next);
            try { localStorage.setItem('theme', next); } catch (e) {}
            syncIcon();
        });
    }

    function injectFooter() {
        const placeholder = document.getElementById('footer-placeholder');
        if (!placeholder) return;

        const sub = /\/(blog|drone|port)\//.test(window.location.pathname) ? '../' : '';

        const footer = `
    <footer>
        <div class="footer-inner">
            <div>
                <div class="footer-brand">Meraj Hossain Promit</div>
                <div class="footer-tag">Robot learning &middot; Locomotion &middot; Sim-to-real</div>
            </div>
            <div class="footer-social">
                <a href="https://github.com/promit7473" target="_blank" rel="noopener" aria-label="GitHub"><i class="fab fa-github"></i></a>
                <a href="https://scholar.google.com/citations?user=z-VDe10AAAAJ" target="_blank" rel="noopener" aria-label="Google Scholar"><i class="ai ai-google-scholar"></i></a>
                <a href="https://linkedin.com/in/mhpromit7473" target="_blank" rel="noopener" aria-label="LinkedIn"><i class="fab fa-linkedin"></i></a>
                <a href="mailto:merajhossainpromit@gmail.com" aria-label="Email"><i class="fas fa-envelope"></i></a>
                <a href="${sub}${CV_PATH}" target="_blank" rel="noopener" aria-label="CV"><i class="fas fa-file-lines"></i></a>
            </div>
        </div>
        <div class="footer-meta">
            <span class="footer-clock"></span>
        </div>
    </footer>`;

        placeholder.outerHTML = footer;
    }

    function initMobileMenu() {
        const btn  = document.getElementById('mobile-menu-btn');
        const menu = document.getElementById('mobile-menu');
        if (!btn || !menu) return;
        const icon = btn.querySelector('i');

        btn.addEventListener('click', function () {
            const isOpen = menu.classList.toggle('open');
            if (icon) icon.className = isOpen ? 'fas fa-times' : 'fas fa-bars';
        });
        menu.querySelectorAll('a').forEach(function (link) {
            link.addEventListener('click', function () {
                menu.classList.remove('open');
                if (icon) icon.className = 'fas fa-bars';
            });
        });
    }

    document.addEventListener('DOMContentLoaded', function () {
        injectNav();
        injectFooter();
    });

})();
