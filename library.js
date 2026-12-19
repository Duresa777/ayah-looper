/*! Ayah Looper — © 2026 Duresa Haji. All rights reserved. https://ayahloop.com — see LICENSE */
(() => {
        const grid = document.getElementById('surahGrid');
        const search = document.getElementById('searchInput');
        const reciter = document.getElementById('reciterSelect');
        const STAR = '<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,3 63.6,17.1 83.2,16.8 82.9,36.4 97,50 82.9,63.6 83.2,83.2 63.6,82.9 50,97 36.4,82.9 16.8,83.2 17.1,63.6 3,50 17.1,36.4 16.8,16.8 36.4,17.1"/></svg>';
        let surahs = [];

        // Reciter choices come from the one shared list (saved.js)
        reciter.textContent = '';
        window.AL_SAVED.RECITERS.forEach(r => {
            const o = document.createElement('option');
            o.value = r.rk; o.dataset.key = r.rk; o.dataset.i18n = 'rec_' + r.rk; o.textContent = window.AL_I18N.t('rec_' + r.rk);
            reciter.append(o);
        });
        // Remember the reciter between visits (older visits stored the recording folder)
        const OLD = { mishaari_raashid_al_3afaasee: 'alafasy', 'muhammad_siddeeq_al-minshaawee': 'minshawi', 'mahmood_khaleel_al-husaree': 'husary' };
        let saved = null; try { saved = localStorage.getItem('ayah_reciter'); } catch (e) {}
        saved = OLD[saved] || saved;
        if (saved && [...reciter.options].some(o => o.value === saved)) reciter.value = saved;

        const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

        const t = window.AL_I18N.t;
        const isArabicUI = () => ['ar', 'ur'].includes(window.AL_I18N.lang());
        const arName = (s) => s.name.replace(/^سُورَةُ\s*/, '');

        function linkFor(s) {
            const rk = reciter.value, audio = window.AL_SAVED.audioFor(rk, s.number);
            const q = new URLSearchParams({ audio, title: s.englishName, reciter: t('rec_' + rk), rk, ar: arName(s), n: s.number });
            return 'index.html?' + q.toString();
        }

        function itemFor(s) {
            const rk = reciter.value;
            const it = { audio: window.AL_SAVED.audioFor(rk, s.number), title: s.englishName, reciter: t('rec_' + rk), rk, ar: arName(s), number: s.number };
            it.id = window.AL_SAVED.idFor(it);
            return it;
        }

        // Keep bookmarks in step without redrawing the grid
        function paintBookmarks() {
            grid.querySelectorAll('.card-save').forEach(b => {
                const on = window.AL_SAVED.has(b.dataset.id);
                b.setAttribute('aria-pressed', on);
                b.querySelector('i').className = (on ? 'ph-fill' : 'ph') + ' ph-bookmark-simple';
                b.title = t(on ? 'unsaveSurah' : 'saveSurah');
            });
        }
        window.addEventListener('ayah:saved', paintBookmarks);

        // ---------- Forgiving search ----------
        // Latin: lowercase, no accents, spaces, hyphens or apostrophes, and common
        // transliteration differences folded together (Yaseen = Yasin, Al-Faatiha = Fatihah)
        function latinKey(str) {
            return String(str).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
                .replace(/\b(surah|surat|sura|sourate|sure)\b/g, ' ')
                .replace(/ah\b/g, 'a')
                .replace(/[^a-z]/g, '')
                .replace(/aa+/g, 'a').replace(/ee+|ii+/g, 'i').replace(/oo+|ou|uu+/g, 'u')
                .replace(/dh/g, 'd').replace(/th/g, 't').replace(/q/g, 'k').replace(/e/g, 'i')
                .replace(/(.)\1+/g, '$1');
        }
        // Arabic: drop vowel marks and tatweel, unify alef/yaa/taa marbuta, drop the word "surah"
        function arabicKey(str) {
            return String(str)
                .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
                .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
                .replace(/\u0633\u0648\u0631\u0647/g, '')
                .replace(/[^\u0621-\u064A]/g, '');
        }

        function render() {
            const q = search.value;
            const qLatin = latinKey(q), qArabic = arabicKey(q), qNum = q.trim().replace(/[^0-9]/g, '');
            const list = surahs.filter(s => {
                if (!qLatin && !qArabic) return !q.trim() || (qNum && String(s.number) === qNum);
                if (/^\s*\d+\s*$/.test(q)) return String(s.number) === qNum;
                return (qLatin && (s._lat.includes(qLatin) || s._mean.includes(qLatin)))
                    || (qArabic && s._ar.includes(qArabic));
            });
            grid.textContent = '';
            if (!list.length) {
                const st = el('div', 'state'); st.append(el('p', null, t('noMatch', { q: search.value })));
                grid.append(st); return;
            }
            const arUI = isArabicUI(), en = window.AL_I18N.lang() === 'en';
            const frag = document.createDocumentFragment();
            list.forEach(s => {
                const a = el('a', 'surah-card'); a.href = linkFor(s);
                const med = el('span', 'medallion'); med.innerHTML = STAR; med.append(el('span', null, s.number));
                const names = el('div', 'surah-names');
                const kind = t(s.revelationType === 'Medinan' ? 'medinan' : 'meccan');
                const meta = [en ? s.englishNameTranslation : kind, t('ayahsCount', { n: s.numberOfAyahs })].join(' · ');
                if (arUI) {
                    // Arabic & Urdu readers: the Arabic name leads, transliteration on the side
                    names.append(el('h3', 'arabic', arName(s)), el('p', null, meta));
                    a.append(med, names, el('span', 'surah-names', s.englishName));
                    a.lastChild.style.cssText = 'flex:none;color:var(--text-muted);font-size:.85rem';
                } else {
                    names.append(el('h3', null, s.englishName), el('p', null, meta));
                    a.append(med, names, el('span', 'surah-ar arabic', arName(s)));
                }
                // Bookmark sits beside the card link (a button can't live inside a link)
                const item = itemFor(s);
                const on = window.AL_SAVED.has(item.id);
                const bm = el('button', 'save-toggle icon-only card-save');
                bm.type = 'button';
                bm.dataset.id = item.id;
                bm.setAttribute('aria-pressed', on);
                bm.innerHTML = `<i class="${on ? 'ph-fill' : 'ph'} ph-bookmark-simple"></i>`;
                bm.title = t(on ? 'unsaveSurah' : 'saveSurah'); bm.setAttribute('aria-label', bm.title + ': ' + s.englishName);
                bm.addEventListener('click', () => { window.AL_SAVED.toggle(itemFor(s)); bm.classList.remove('pop'); void bm.offsetWidth; bm.classList.add('pop'); });
                const wrap = el('div', 'surah-item'); wrap.append(a, bm);
                frag.append(wrap);
            });
            grid.append(frag);
        }

        async function load() {
            grid.innerHTML = Array.from({ length: 12 }, () => '<div class="skeleton"></div>').join('');
            try {
                const res = await fetch('https://api.alquran.cloud/v1/surah');
                if (!res.ok) throw new Error(res.status);
                surahs = (await res.json()).data;
                surahs.forEach(s => { s._lat = latinKey(s.englishName); s._mean = latinKey(s.englishNameTranslation); s._ar = arabicKey(s.name); });
                render();
            } catch (err) {
                console.error('Error loading surahs:', err);
                grid.textContent = '';
                const st = el('div', 'state');
                st.append(el('p', null, t('libError')));
                const retry = el('button', 'action-btn'); retry.innerHTML = '<i class="ph ph-arrow-clockwise"></i> '; retry.append(t('tryAgain'));
                retry.addEventListener('click', load);
                st.append(retry); grid.append(st);
            }
        }

        search.addEventListener('input', render);
        reciter.addEventListener('change', () => { try { localStorage.setItem('ayah_reciter', reciter.value); } catch (e) {} if (surahs.length) render(); });

        window.AL_I18N.apply();
        window.addEventListener('ayah:lang', () => { if (surahs.length) render(); });

        load();
    })();
