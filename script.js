// --- MAIN JAVASCRIPT ---
// Nav mobile toggle lives in components.js. This file: subtle reveal + footer clock.

document.addEventListener('DOMContentLoaded', function () {

    // Gentle fade-in for cards / entries as they enter the viewport
    const revealables = document.querySelectorAll('[data-reveal]');
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (revealables.length && 'IntersectionObserver' in window && !reduceMotion) {
        const io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

        revealables.forEach(function (el) {
            el.style.opacity = '0';
            el.style.transform = 'translateY(14px)';
            el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
            io.observe(el);
        });
    }

    // Footer clock — visitor local time + Dhaka (GMT+6)
    function updateFooterClock() {
        const clocks = document.querySelectorAll('.footer-clock');
        if (!clocks.length) return;
        const now = new Date();
        const opts = { hour: 'numeric', minute: '2-digit', hour12: true };
        const local = now.toLocaleTimeString(undefined, opts);
        const dhaka = now.toLocaleTimeString('en-US', Object.assign({ timeZone: 'Asia/Dhaka' }, opts));
        clocks.forEach(function (el) {
            el.textContent = `Dhaka ${dhaka}  ·  your time ${local}  ·  © ${now.getFullYear()} Meraj Hossain Promit`;
        });
    }
    updateFooterClock();
    setInterval(updateFooterClock, 30000);

    // Visitor card: lift the widget's own counts into the site's chips
    const visPanel = document.querySelector('.vis-panel');
    function syncVisitors() {
        const v = document.querySelector('.mapmyvisitors-visitors');
        if (!v || !v.textContent.trim()) return false;
        const m = v.textContent.match(/([\d,]+)\s*(\w+)/);
        if (m) {
            document.getElementById('vis-count').textContent = m[1];
            document.getElementById('vis-unit').textContent = m[2].toLowerCase();
        }
        const d = document.querySelector('.mapmyvisitors-date');
        if (d && d.textContent.trim()) document.getElementById('vis-range').textContent = d.textContent.trim().replace(/\s*-\s*/, ' to ');
        fitVisitors();
        return true;
    }
    function fitVisitors() {
        const ctl = document.querySelector('.vis-panel .mapmyvisitors-map-control');
        const map = document.querySelector('.vis-panel .mapmyvisitors-map');
        if (!ctl || !map) return;
        ctl.style.zoom = '';
        const avail = visPanel.clientWidth - parseFloat(getComputedStyle(visPanel).paddingLeft) * 2;
        const w = map.offsetWidth;
        if (w > avail && avail > 0) ctl.style.zoom = (avail / w).toFixed(3);
    }
    window.addEventListener('resize', fitVisitors);
    if (visPanel && !syncVisitors()) {
        const mo = new MutationObserver(function () { if (syncVisitors()) mo.disconnect(); });
        mo.observe(visPanel, { childList: true, subtree: true, characterData: true });
    }
});
