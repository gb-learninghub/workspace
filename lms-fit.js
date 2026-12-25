/* lms-fit.js - máy tính có chuột, cửa sổ hẹp (800-1440px): thu nhỏ cả trang theo tỉ lệ,
   giữ bố cục desktop 1440px thay vì đổi sang bố cục màn nhỏ. iPad, điện thoại không đổi. */
(function () {
    'use strict';
    const BASE = 1440, MIN = 800, html = document.documentElement;
    const VU = /(\d*\.?\d+)(d|s|l)?(vh|vw|vmin|vmax)\b/g, HAS = /\d(d|s|l)?(vh|vw|vmin|vmax)\b/;
    let cur = 1;
    const walk = (rules, z) => { for (const r of rules) {
        if (r.media && r.cssRules) {
            if (r._q == null) r._q = r.media.mediaText;
            const q = z === 1 ? r._q : r._q.replace(/\((min|max)-width\s*:\s*([\d.]+)px\)/g, (m, k, n) =>
                ((k === 'min' ? BASE >= +n : BASE <= +n) ? '(min-width:0px)' : '(max-width:0px)'));
            if (q !== r.media.mediaText) r.media.mediaText = q;
            walk(r.cssRules, z);
        } else if (r.style) {
            if (r._v === undefined) { r._v = null; for (const p of r.style) { const v = r.style.getPropertyValue(p); if (v && HAS.test(v)) (r._v = r._v || {})[p] = [v, r.style.getPropertyPriority(p)]; } }
            if (r._v) for (const p in r._v) {
                const [v, pr] = r._v[p];
                r.style.setProperty(p, z === 1 ? v : v.replace(VU, (m) => 'calc(' + m + ' / ' + z + ')'), pr);
            }
            if (r.cssRules) walk(r.cssRules, z);
        } else if (r.cssRules) walk(r.cssRules, z);
    } };
    const run = () => {
        const w = innerWidth, desk = matchMedia('(hover:hover) and (pointer:fine)').matches;
        const z = desk && w < BASE && w >= MIN ? +(w / BASE).toFixed(4) : 1;
        html.style.zoom = z === 1 ? '' : z;
        if (z === cur && z === 1) return;
        for (const sh of document.styleSheets) { try { walk(sh.cssRules, z); } catch (e) { /* CSS khác tên miền */ } }
        cur = z;
    };
    let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(run, 80); });
    if (document.readyState === 'loading') { run(); document.addEventListener('DOMContentLoaded', run); } else run(); /* chạy ngay ở head để trang không co lại sau khi đã hiện */
    addEventListener('load', run);
})();
