/*! Ayah Looper — © 2026 Duresa Haji. All rights reserved. https://ayahloop.com — see LICENSE */
// "What's new" card: shown once to people who used Ayah Looper before this update.
// First-time visitors never see it (everything is new to them).
(() => {
    const UPDATE = '2026-12-mushaf';           // change this for the next update's card
    const KEY = 'ayah_seen_update';
    let store;
    try { store = window.localStorage; } catch (e) { return; }
    if (!store) return;
    let seen = null, returning = false;
    try {
        seen = store.getItem(KEY);
        for (let i = 0; i < store.length; i++) { const k = store.key(i); if (k && k !== KEY && k.startsWith('ayah')) { returning = true; break; } }
    } catch (e) { return; }
    const markSeen = () => { try { store.setItem(KEY, UPDATE); } catch (e) {} };
    if (seen === UPDATE) return;
    if (!returning) { markSeen(); return; }

    const t = (k) => window.AL_I18N ? window.AL_I18N.t(k) : k;
    const STAR = '<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,0 64.64,14.64 85.36,14.64 85.36,35.36 100,50 85.36,64.64 85.36,85.36 64.64,85.36 50,100 35.36,85.36 14.64,85.36 14.64,64.64 0,50 14.64,35.36 14.64,14.64 35.36,14.64"/></svg>';

    function build() {
        const card = document.createElement('aside');
        card.className = 'whats-new';
        card.setAttribute('role', 'dialog');
        card.setAttribute('aria-labelledby', 'wnTitle');
        card.innerHTML = `
            <div class="wn-head">
                <span class="wn-star">${STAR}<i class="ph-fill ph-sparkle"></i></span>
                <div><p class="wn-kicker" data-i18n="wnKicker"></p><h2 id="wnTitle" data-i18n="wnTitle"></h2></div>
                <button class="wn-x" data-i18n-aria="wnClose"><i class="ph ph-x"></i></button>
            </div>
            <ul class="wn-list">
                <li><i class="ph ph-book-open-text"></i><span data-i18n-html="wnM"></span></li>
                <li><i class="ph ph-microphone-stage"></i><span data-i18n-html="wn0"></span></li>
                <li><i class="ph ph-rows"></i><span data-i18n-html="wn1"></span></li>
                <li><i class="ph ph-waveform"></i><span data-i18n-html="wn2"></span></li>
                <li><i class="ph ph-list-numbers"></i><span data-i18n-html="wn3"></span></li>
            </ul>
            <button class="action-btn primary wn-ok" data-i18n="wnGotIt"></button>`;
        // fill the text from the dictionary (our own strings only)
        card.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
        card.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
        card.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
        const close = () => {
            markSeen();
            card.classList.remove('show');
            document.removeEventListener('keydown', onKey);
            setTimeout(() => card.remove(), 400);
        };
        const onKey = (e) => { if (e.key === 'Escape') close(); };
        card.querySelector('.wn-x').addEventListener('click', close);
        card.querySelector('.wn-ok').addEventListener('click', close);
        document.addEventListener('keydown', onKey);
        window.addEventListener('ayah:lang', () => {
            card.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
            card.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
        });
        document.body.appendChild(card);
        setTimeout(() => card.classList.add('show'), 900);   // let the page settle first
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
