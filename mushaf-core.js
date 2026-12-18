/* =========================================================
   Shared Mushaf drawing: the classic 15-line Madinah print (King Fahd Complex, 1405 H).
   Used by the Mushaf page (mushaf.js) and the Mushaf view in the player (player-mushaf.js).
   Pages are drawn with the Complex's own page fonts, word by word on the printed line.
   ========================================================= */
(() => {
  const t = (k, v) => window.AL_I18N.t(k, v);
  const API = 'https://api.quran.com/api/v4';
  const FONT = (p) => `https://static.qurancdn.com/fonts/quran/hafs/v1/woff2/p${p}.woff2`;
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
  const pageData = new Map();
  function loadPage(p) {
    if (!pageData.has(p)) {
      pageData.set(p, (async () => {
        const d = await getJSON(`${API}/verses/by_page/${p}?words=true&word_fields=code_v1,line_number,position&fields=chapter_id,juz_number&per_page=50`);
        const words = [], verses = [];
        let juz = 0;
        (d.verses || []).forEach(v => {
          const m = /^(\d{1,3}):(\d{1,3})$/.exec(v && v.verse_key || '');
          if (!m || !intIn(m[1], 1, 114) || !intIn(m[2], 1, 286)) return;
          const s = +m[1], a = +m[2];
          juz = juz || intIn(v.juz_number, 1, 30) || 0;
          verses.push({ s, a });
          (v.words || []).forEach(w => {
            const line = intIn(w.line_number, 1, 15);
            const code = typeof w.code_v1 === 'string' ? w.code_v1.slice(0, 8) : '';
            if (line && code) words.push({ s, a, line, code, pos: intIn(w.position, 1, 999) || 0, end: w.char_type_name === 'end' });
          });
        });
        if (!words.length) throw new Error('empty page');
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
    const d = await getJSON(`${API}/verses/by_key/${s}:${a}?fields=page_number`);
    const p = intIn(d && d.verse && d.verse.page_number, 1, LAST);
    if (p) ayahPage.set(k, p);
    return p;
  }

  // ---------------------------------------------------------------- drawing a page
  const built = new Map();                  // page → element (kept, so turning back is instant)
  function corner(pos) { const c = el('i', 'mu-corner ' + pos); c.innerHTML = STAR; return c; }

  function buildPage(p) {
    if (built.has(p)) return built.get(p);
    const page = el('section', 'mu-page' + (p <= 2 ? ' opening' : ''));
    page.dataset.page = p;
    page.setAttribute('aria-label', t('muPage', { n: p }));
    page.append(corner('tl'), corner('tr'), corner('bl'), corner('br'));
    const head = el('div', 'mu-runhead');
    const text = el('div', 'mu-text loading');
    const foot = el('div', 'mu-foot'); foot.append(el('span', 'mu-num', arNum(p)));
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
    // running head: surah on the right, juz on the left, as printed
    const head = page.querySelector('.mu-runhead');
    head.textContent = '';
    const firstS = data.words[0].s;
    head.append(el('span', null, chapter(firstS).ar ? 'سورة ' + chapter(firstS).ar : ''), el('span', null, data.juz ? 'الجزء ' + arNum(data.juz) : ''));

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
        const l = el('i', 'mu-hstar'); l.innerHTML = STAR;
        const r = el('i', 'mu-hstar'); r.innerHTML = STAR;
        h.append(l, el('span', null, 'سُورَةُ ' + chapter(sp.head).ar), r);
        line.append(h);
      } else if (sp && sp.basmala) {
        const b = el('div', 'mu-basmala');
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
    if (!sizes.has(p)) {
      text.classList.add('measure');
      let max = 0;
      text.querySelectorAll('.mu-line').forEach(line => {
        const ws = line.querySelectorAll('.mu-w');
        if (!ws.length) return;
        let w = 0; ws.forEach(s => { w += s.getBoundingClientRect().width; });
        max = Math.max(max, w);
      });
      let bw = 0; text.querySelectorAll('.mu-basmala span').forEach(s => { bw += s.getBoundingClientRect().width; });
      text.classList.remove('measure');
      const inner = 88.8;                                  // text width as % of the page (padding 5.6% each side)
      if (!max) return;                                    // not on screen yet: sized when it is shown
      const size = p <= 2 ? Math.min(inner * 100 / max * 0.8, 12) : Math.min(inner * 100 / max * 0.985, 6.2);
      sizes.set(p, { size, bas: bw ? Math.min(inner * 0.6 * 100 / bw, size * 1.7) : size });
    }
    const z = sizes.get(p);
    text.style.fontSize = z.size + 'cqw';
    page.querySelectorAll('.mu-basmala').forEach(b => { b.style.fontFamily = '"qcf1"'; b.style.fontSize = z.bas + 'cqw'; });
  }

  const M = {
    API, LAST, JUZ, THIRDS, STAR, arNum, store, intIn, el, getJSON, t,
    chapter, sname, mainSurah, loadChapters, loadPage, loadFont, loadBasmala, pageOf,
    buildPage, fit, built, pageData, ayahPage, onPageReady: null
  };
  window.AL_MUSHAF = M;
})();
