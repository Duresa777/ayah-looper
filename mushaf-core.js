/*! Ayah Looper — © 2026 Duresa Haji. All rights reserved. https://ayahloop.com — see LICENSE */
/* =========================================================
   Shared Mushaf drawing: the classic 15-line Madinah print (King Fahd Complex, 1405 H).
   Used by the Mushaf page (mushaf.js) and the Mushaf view in the player (player-mushaf.js).
   Pages are drawn with the Complex's own page fonts, word by word on the printed line.
   ========================================================= */
(() => {
  const t = (k, v) => window.AL_I18N.t(k, v);
  const API = 'https://api.quran.com/api/v4';
  // The 1421 H Madinah print (King Fahd Complex "V2" page fonts). Its line layout is Quran.com's mushaf 1,
  // and "Split into Mushaf pages" uses the same layout, so the parts you loop match the lines you read.
  const FONT = (p) => `https://static.qurancdn.com/fonts/quran/hafs/v2/woff2/p${p}.woff2`;
  const LAYOUT = 'mushaf=1';
  const JUZ_AR = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
    'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر', 'التاسع عشر', 'العشرون',
    'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون', 'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون',
    'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون'];
  const LAST = 604;
  // first page of each juz in the Madinah print
  const JUZ = [1, 22, 42, 62, 82, 102, 121, 142, 162, 182, 201, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582];
  const THIRDS = [[1, 5], [6, 10], [11, 15]];
  const STAR = '<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,3 63.6,17.1 83.2,16.8 82.9,36.4 97,50 82.9,63.6 83.2,83.2 63.6,82.9 50,97 36.4,82.9 16.8,83.2 17.1,63.6 3,50 17.1,36.4 16.8,16.8 36.4,17.1"/></svg>';
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const arNum = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d]);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  const intIn = (v, a, b) => { v = Number(v); return Number.isInteger(v) && v >= a && v <= b ? v : null; };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  async function getJSON(url) {
    const r = await fetch(url, { credentials: 'omit' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }

  // ---------------------------------------------------------------- data
  let chapters = [];                       // [1..114] → { id, en, ar, page, ayahs }
  const chapter = (s) => chapters[s] || { id: s, en: 'Surah ' + s, ar: '', page: 1, ayahs: 0, meaning: '' };
  // the surah's name as this reader expects it: Arabic in Arabic and Urdu, transliterated elsewhere
  const sname = (s) => (['ar', 'ur'].includes(window.AL_I18N.lang()) && chapter(s).ar) ? chapter(s).ar : chapter(s).en;
  async function loadChapters() {
    const d = await getJSON(`${API}/chapters?language=en`);
    (d.chapters || []).forEach(c => {
      const id = intIn(c.id, 1, 114); if (!id) return;
      const pages = Array.isArray(c.pages) ? c.pages : [];
      chapters[id] = {
        id, en: String(c.name_simple || '').slice(0, 40), ar: String(c.name_arabic || '').slice(0, 30),
        page: intIn(pages[0], 1, LAST) || 1, ayahs: intIn(c.verses_count, 1, 286) || 0,
        meaning: String((c.translated_name && c.translated_name.name) || '').slice(0, 60)
      };
    });
  }

  // the surah a page is "about": the last one that starts on it, otherwise the one it continues
  const mainSurah = (d) => { const st = d.words.filter(w => w.a === 1).map(w => w.s); return st.length ? st[st.length - 1] : d.words[0].s; };
  // Quran.com picks a page's ayahs by the older print's page boundaries even when asked for the 1421
  // layout, so fetch the neighbouring pages too and keep exactly the words whose 1421 page is this one.
  const raw = new Map();
  function loadRaw(q) {
    if (!raw.has(q)) raw.set(q, getJSON(`${API}/verses/by_page/${q}?words=true&word_fields=code_v2,line_number,position,v2_page&fields=chapter_id,juz_number&per_page=50&${LAYOUT}`)
      .catch(e => { raw.delete(q); throw e; }));
    return raw.get(q);
  }
  const pageData = new Map();
  function loadPage(p) {
    if (!pageData.has(p)) {
      pageData.set(p, (async () => {
        const own = loadRaw(p);
        const near = [p - 1, p + 1].filter(q => q >= 1 && q <= LAST).map(q => loadRaw(q).catch(() => null));
        const all = [await own, ...(await Promise.all(near))].filter(Boolean);
        const seen = new Set(), words = [], vkeys = new Map();
        let juz = 0;
        all.forEach(d => (d.verses || []).forEach(v => {
          const m = /^(\d{1,3}):(\d{1,3})$/.exec(v && v.verse_key || '');
          if (!m || !intIn(m[1], 1, 114) || !intIn(m[2], 1, 286)) return;
          const s = +m[1], a = +m[2];
          (v.words || []).forEach(w => {
            if (intIn(w.v2_page, 1, LAST) !== p) return;
            const line = intIn(w.line_number, 1, 15), pos = intIn(w.position, 1, 999) || 0;
            const code = typeof w.code_v2 === 'string' ? w.code_v2.slice(0, 8) : '';
            const id = s + ':' + a + ':' + pos;
            if (!line || !code || seen.has(id)) return;
            seen.add(id);
            words.push({ s, a, line, code, pos, end: w.char_type_name === 'end' });
            if (!vkeys.has(s + ':' + a)) { vkeys.set(s + ':' + a, { s, a }); juz = juz || intIn(v.juz_number, 1, 30) || 0; }
          });
        }));
        if (!words.length) throw new Error('empty page');
        // an ayah number always closes its ayah's line (the data sometimes puts a line-ending number on the next line)
        const lineOf = new Map(words.map(w => [w.s + ':' + w.a + ':' + w.pos, w.line]));
        words.forEach(w => { if (w.end) { const prev = lineOf.get(w.s + ':' + w.a + ':' + (w.pos - 1)); if (prev && prev < w.line) w.line = prev; } });
        words.sort((x, y) => x.line - y.line || x.s - y.s || x.a - y.a || x.pos - y.pos);
        const verses = [...vkeys.values()].sort((x, y) => x.s - y.s || x.a - y.a);
        return { p, words, verses, juz };
      })().catch(e => { pageData.delete(p); throw e; }));
    }
    return pageData.get(p);
  }
  const fonts = new Map();
  function loadFont(p) {
    if (!fonts.has(p)) {
      const face = new FontFace('qcf' + p, `url(${FONT(p)}) format("woff2")`, { display: 'block' });
      fonts.set(p, face.load().then(f => { document.fonts.add(f); return true; }).catch(e => { fonts.delete(p); throw e; }));
    }
    return fonts.get(p);
  }
  // The basmala above each surah is drawn with page 1's font: the same calligraphy as Al-Fatiha's first ayah
  let basmala = null;
  function loadBasmala() {
    if (!basmala) basmala = Promise.all([loadPage(1), loadFont(1)])
      .then(([d]) => d.words.filter(w => w.s === 1 && w.a === 1 && !w.end).map(w => w.code))
      .catch(e => { basmala = null; throw e; });
    return basmala;
  }
  const ayahPage = new Map();               // "s:a" → page, learned from loaded pages
  async function pageOf(s, a) {
    const k = s + ':' + a;
    if (ayahPage.has(k)) return ayahPage.get(k);
    const d = await getJSON(`${API}/verses/by_key/${s}:${a}?words=true&word_fields=v2_page&${LAYOUT}`);
    const ws = (d && d.verse && d.verse.words) || [];
    const p = intIn(ws.length ? ws[0].v2_page : null, 1, LAST);
    if (p) ayahPage.set(k, p);
    return p;
  }

  // ---------------------------------------------------------------- drawing a page
  const built = new Map();                  // page → element (kept, so turning back is instant)

  // ---- ornaments (drawn for Ayah Looper: a green floral band for surah titles, a cartouche for page numbers)
  function rosette(cx, cy, r) {
    let g = `<circle cx="${cx}" cy="${cy}" r="${r * 1.12}" class="o-ring"/>`;
    for (let i = 0; i < 8; i++) {
      const a = i * 45, cls = i % 2 ? 'o-pet2' : 'o-pet1';
      g += `<ellipse cx="${cx}" cy="${cy - r * 0.5}" rx="${r * 0.24}" ry="${r * 0.46}" class="${cls}" transform="rotate(${a} ${cx} ${cy})"/>`;
    }
    return g + `<circle cx="${cx}" cy="${cy}" r="${r * 0.2}" class="o-eye"/>`;
  }
  function vines(x0, x1) {
    // a flowing double scroll: one stem waving through the field, curling into tendrils, with leaves and rose buds
    const P = 92, n = Math.max(1, Math.round((x1 - x0) / P)), w = (x1 - x0) / n;
    let stem = `M${x0},55`, stem2 = `M${x0},55`, deco = '';
    for (let i = 0; i < n; i++) {
      const x = x0 + i * w, m = x + w / 2, e = x + w, up = i % 2 === 0;
      const y1 = up ? 26 : 84, y2 = up ? 84 : 26;
      stem += ` C${x + w * 0.18},${y1} ${m - w * 0.18},${y1} ${m},55 S${e - w * 0.18},${y2} ${e},55`;
      stem2 += ` C${x + w * 0.18},${y2} ${m - w * 0.18},${y2} ${m},55 S${e - w * 0.18},${y1} ${e},55`;
      deco += `<circle cx="${x}" cy="55" r="3.2" class="o-eye"/>`;
      // tendrils curling off the crests
      const cx = x + w * 0.25, cy = up ? 34 : 76, dir = up ? 1 : -1;
      deco += `<path d="M${cx},${cy} c${w * 0.08},${-14 * dir} ${w * 0.26},${-10 * dir} ${w * 0.22},${4 * dir} c${-w * 0.03},${8 * dir} ${-w * 0.13},${7 * dir} ${-w * 0.11},${-1 * dir}" class="o-curl"/>`;
      const dx = m + w * 0.25, dy = up ? 76 : 34;
      deco += `<path d="M${dx},${dy} c${w * 0.08},${14 * dir} ${w * 0.26},${10 * dir} ${w * 0.22},${-4 * dir} c${-w * 0.03},${-8 * dir} ${-w * 0.13},${-7 * dir} ${-w * 0.11},${dir}" class="o-curl"/>`;
      // a leaf and a bud on the stem
      deco += `<ellipse cx="${m}" cy="55" rx="5.5" ry="11" class="o-bud" transform="rotate(${up ? 35 : -35} ${m} 55)"/>`;
      deco += `<ellipse cx="${x + w * 0.5}" cy="${up ? 24 : 86}" rx="9" ry="4" class="o-leaf"/>`;
    }
    return `<path d="${stem2}" class="o-vine2"/><path d="${stem}" class="o-vine"/>${deco}`;
  }
  const BAND = `<svg class="mu-band-art" viewBox="0 0 1000 110" aria-hidden="true">
    <rect x="2" y="2" width="996" height="106" class="o-edge"/><rect x="10" y="10" width="980" height="90" class="o-field"/><rect x="15" y="15" width="970" height="80" class="o-inner"/>
    ${vines(16, 318)}${vines(682, 984)}${rosette(180, 55, 30)}${rosette(820, 55, 30)}
    <circle cx="318" cy="55" r="6" class="o-eye"/><circle cx="682" cy="55" r="6" class="o-eye"/>
    <path d="M318,55 C342,55 352,14 396,14 L604,14 C648,14 658,55 682,55 C658,55 648,96 604,96 L396,96 C352,96 342,55 318,55Z" class="o-cart"/>
    <path d="M332,55 C352,55 362,21 398,21 L602,21 C638,21 648,55 668,55 C648,55 638,89 602,89 L398,89 C362,89 352,55 332,55Z" class="o-cart-in"/>
  </svg>`;
  const NUMBOX = `<svg class="mu-num-art" viewBox="0 0 260 64" aria-hidden="true">
    ${rosette(34, 32, 18)}<rect x="56" y="10" width="196" height="44" rx="16" class="o-cart"/><rect x="62" y="15" width="184" height="34" rx="12" class="o-cart-in"/>
  </svg>`;

  function buildPage(p) {
    if (built.has(p)) return built.get(p);
    const page = el('section', 'mu-page' + (p <= 2 ? ' opening' : ''));
    page.dataset.page = p;
    page.setAttribute('aria-label', t('muPage', { n: p }));
    const head = el('div', 'mu-runhead');
    const text = el('div', 'mu-text loading');
    // the page number sits on the outer corner: right on odd pages, left on even ones, as printed
    const foot = el('div', 'mu-foot ' + (p % 2 ? 'odd' : 'even'));
    const num = el('span', 'mu-num'); num.innerHTML = NUMBOX; num.append(el('b', null, arNum(p)));
    foot.append(num);
    const state = el('div', 'mu-state'); state.innerHTML = '<div class="mu-state-in"><span class="mu-spin"></span></div>';
    page.append(head, text, foot, state);
    built.set(p, page);
    if (built.size > 14) { const first = built.keys().next().value; if (first !== p) built.delete(first); }
    fill(page, p);
    return page;
  }

  async function fill(page, p) {
    const state = page.querySelector('.mu-state'), text = page.querySelector('.mu-text');
    try {
      const [data, , bas] = await Promise.all([loadPage(p), loadFont(p), loadBasmala(), document.fonts.ready]);
      data.verses.forEach(v => ayahPage.set(v.s + ':' + v.a, p));
      draw(page, data, bas);
      fit(page, p);
      state.remove();
      text.classList.remove('loading');
      if (M.onPageReady) M.onPageReady(page);
    } catch (e) {
      console.error('Mushaf page failed:', p, e);
      state.textContent = '';
      const box = el('div', 'mu-state-in');
      box.append(el('p', null, t('muError')));
      const retry = el('button', 'action-btn'); retry.type = 'button'; retry.textContent = t('tryAgain');
      retry.addEventListener('click', () => { state.innerHTML = '<div class="mu-state-in"><span class="mu-spin"></span></div>'; fill(page, p); });
      box.append(retry); state.append(box);
    }
  }

  function draw(page, data, bas) {
    const p = data.p;
    // running head: the juz on the right, every surah on the page on the left
    const head = page.querySelector('.mu-runhead');
    head.textContent = '';
    const surahs = [...new Set(data.words.map(w => w.s))];
    head.append(el('span', 'rh-juz', data.juz ? 'الجزء ' + JUZ_AR[data.juz - 1] : ''), el('span', 'rh-surahs', surahs.map(x => chapter(x).ar).filter(Boolean).join('   ')));

    const text = page.querySelector('.mu-text');
    text.textContent = '';
    text.style.fontFamily = `"qcf${p}"`;
    const lines = Array.from({ length: 15 }, () => []);
    data.words.forEach(w => lines[w.line - 1].push(w));
    // A surah's title takes the line(s) just before its first ayah: title + basmala
    // (Al-Fatiha's basmala is its first ayah, and At-Tawbah has none).
    const special = {};
    const firstLine = {};
    data.words.forEach(w => { if (w.a === 1 && !(w.s in firstLine)) firstLine[w.s] = w.line; });
    Object.keys(firstLine).forEach(k => {
      const s = +k, L = firstLine[s];
      if (s === 1 || s === 9) { if (L - 1 >= 1) special[L - 1] = { head: s }; }
      else { if (L - 2 >= 1) special[L - 2] = { head: s }; if (L - 1 >= 1) special[L - 1] = { basmala: true }; }
    });
    const opening = p <= 2;
    for (let i = 1; i <= 15; i++) {
      const sp = special[i], ws = lines[i - 1];
      if (opening && !sp && !ws.length) continue;
      const line = el('div', 'mu-line');
      if (sp && sp.head) {
        const h = el('div', 'mu-head');
        h.innerHTML = BAND;
        h.append(el('span', null, 'سُورَةُ ' + chapter(sp.head).ar));
        line.append(h);
      } else if (sp && sp.basmala) {
        const b = el('div', 'mu-basmala');
        b.style.fontFamily = '"qcf1"';
        bas.forEach(code => { const s = el('span', null, code); b.append(s); });
        line.append(b);
      } else {
        ws.forEach(w => {
          const s = el('span', 'mu-w', w.code);
          s.dataset.k = w.s + ':' + w.a;
          if (w.pos) s.dataset.p = w.pos;
          if (w.end) {
            s.classList.add('end');
            s.tabIndex = 0;
            s.setAttribute('role', 'button');
            s.setAttribute('aria-label', t('muAyahOf', { surah: sname(w.s), a: w.a }));
          }
          line.append(s);
        });
      }
      text.append(line);
    }
  }

  // Size the page font so the longest line fills the width exactly (in container units: it then
  // scales with the page on any screen). The basmala is sized the same way, to half a line.
  const sizes = new Map();
  function fit(page, p) {
    const text = page.querySelector('.mu-text');
    // natural widths at 100px, measured once per page; the size then follows this page's real margins
    if (!sizes.has(p)) {
      text.classList.add('measure');
      let max = 0;
      const widths = [];
      text.querySelectorAll('.mu-line').forEach(line => {
        const ws = line.querySelectorAll('.mu-w');
        let w = 0; ws.forEach(s => { w += s.getBoundingClientRect().width; });
        widths.push(w);
        max = Math.max(max, w);
      });
      // short lines (a surah's last line) are centered in the print, not stretched across the page
      text.querySelectorAll('.mu-line').forEach((line, i) => line.classList.toggle('short', widths[i] > 0 && widths[i] < max * 0.78));
      let bw = 0; const firstBas = text.querySelector('.mu-basmala');   // one basmala (a page can hold several)
      if (firstBas) firstBas.querySelectorAll('span').forEach(s => { bw += s.getBoundingClientRect().width; });
      text.classList.remove('measure');
      if (!max) return;                                    // not on screen yet: sized when it is shown
      sizes.set(p, { max, bw });
    }
    const z = sizes.get(p), pw = page.clientWidth;
    if (!pw) return;
    const cs = getComputedStyle(page);
    const inner = (pw - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / pw * 100;   // text width, % of the page
    const size = p <= 2 ? Math.min(inner * 100 / z.max * 0.9, 13) : Math.min(inner * 100 / z.max * 0.985, 6.2);
    const bas = z.bw ? Math.min(inner * (p <= 2 ? 0.5 : 0.56) * 100 / z.bw, size * (p <= 2 ? 1.15 : 2.4)) : size;
    text.style.fontSize = size + 'cqw';
    page.querySelectorAll('.mu-basmala').forEach(b => { b.style.fontFamily = '"qcf1"'; b.style.fontSize = bas + 'cqw'; });
  }

  // ---- full screen: the page takes the whole screen (and the browser's real full screen where it has one)
  let exitBtn = null;
  function setFocus(on) {
    document.body.classList.toggle('mu-focus', on);
    if (on && !exitBtn) {
      exitBtn = el('button', 'mu-exitfs'); exitBtn.type = 'button';
      exitBtn.innerHTML = '<i class="ph ph-arrows-in"></i>';
      exitBtn.addEventListener('click', () => setFocus(false));
      document.body.append(exitBtn);
    }
    if (exitBtn) exitBtn.setAttribute('aria-label', t('muExitFull'));
    const fs = document.fullscreenElement;
    try {
      if (on && !fs && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
      if (!on && fs && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    } catch (e) {}
    window.dispatchEvent(new Event('resize'));
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('mu-focus')) setFocus(false); });
  const inFocus = () => document.body.classList.contains('mu-focus');

  const M = {
    API, LAST, JUZ, JUZ_AR, LAYOUT, THIRDS, STAR, arNum, store, intIn, el, getJSON, t,
    chapter, sname, mainSurah, loadChapters, loadPage, loadFont, loadBasmala, pageOf,
    buildPage, fit, built, pageData, ayahPage, onPageReady: null, setFocus, inFocus
  };
  window.AL_MUSHAF = M;
})();
