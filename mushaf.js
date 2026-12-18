/* =========================================================
   The Madinah Mushaf — classic 15-line print (King Fahd Complex, 1405 H)
   Pages are drawn with the Complex's own page fonts (one font per page),
   word by word on the exact printed line, from Quran.com's data.
   The same line data drives "Split into Mushaf pages", so what you read
   here and the parts you loop in the player always agree.
   ========================================================= */
(() => {
  const $ = (id) => document.getElementById(id);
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
        const d = await getJSON(`${API}/verses/by_page/${p}?words=true&word_fields=code_v1,line_number&fields=chapter_id,juz_number&per_page=50`);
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
            if (line && code) words.push({ s, a, line, code, end: w.char_type_name === 'end' });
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
      paintMarks(page);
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

  // ---------------------------------------------------------------- turning pages
  const spreadMQ = window.matchMedia('(min-width: 1100px) and (orientation: landscape)');
  let page = 1;
  const shown = () => {
    if (!spreadMQ.matches) return [page];
    const first = page % 2 ? page : page - 1;           // odd pages sit on the right, as in the printed Mushaf
    return first + 1 <= LAST ? [first, first + 1] : [first];
  };
  const step = () => (spreadMQ.matches ? 2 : 1);

  function go(p, opts) {
    p = Math.max(1, Math.min(LAST, Math.round(p) || 1));
    page = p;
    const spread = $('muSpread');
    const want = shown();
    const have = [...spread.children].map(n => +n.dataset.page);
    if (want.join() !== have.join()) {
      spread.textContent = '';
      want.forEach(q => spread.append(buildPage(q)));
      spread.classList.toggle('two', want.length === 2);
      want.forEach(q => { const pg = built.get(q); if (pg && !pg.querySelector('.mu-text.loading')) fit(pg, q); });
    }
    store.set('ayah_mushaf_page', String(page));
    const q = new URLSearchParams(location.search);
    q.delete('surah'); q.delete('ayah'); q.set('page', want[0]);
    history.replaceState(null, '', 'mushaf.html?' + q.toString());
    $('muPrev').disabled = want[0] <= 1;
    $('muNext').disabled = want[want.length - 1] >= LAST;
    paintWhere();
    if (!(opts && opts.keepPop)) closePop();
    // fetch the neighbours quietly so the next turn is instant
    [want[want.length - 1] + 1, want[want.length - 1] + 2, want[0] - 1].forEach(n => {
      if (n >= 1 && n <= LAST) { loadPage(n).catch(() => {}); loadFont(n).catch(() => {}); }
    });
  }
  const next = () => go(shown()[0] + step());
  const prev = () => go(shown()[0] - step());

  async function paintWhere() {
    const p = shown()[0];
    let s = null, juz = null;
    try { const d = await loadPage(p); s = mainSurah(d); juz = d.juz; } catch (e) {}
    if (p !== shown()[0]) return;
    const c = s ? chapter(s) : null;
    $('muWhereAr').textContent = c ? c.ar : '';
    $('muWhereName').textContent = c ? sname(c.id) : t('muTitle');
    $('muWhereMeta').textContent = [t('muPage', { n: shown().join('–') }), juz ? t('muJuz', { n: juz }) : null].filter(Boolean).join(' · ');
    if (!playing()) paintNow();
  }

  // ---------------------------------------------------------------- ayah marks (selected / reciting / looping)
  let selected = null, reciting = null, loopKeys = new Set(), hoverK = null;
  function paintMarks(scope) {
    (scope || $('muSpread')).querySelectorAll('.mu-w').forEach(w => {
      const k = w.dataset.k;
      w.classList.toggle('sel', k === selected);
      w.classList.toggle('now', k === reciting);
      w.classList.toggle('looping', loopKeys.has(k));
      w.classList.toggle('hover', k === hoverK);
    });
  }

  // ---------------------------------------------------------------- the ayah menu
  const pop = $('muPop');
  let popFor = null;                          // { s, a, p, third, l1, l2 }
  function openPop(word) {
    const [s, a] = word.dataset.k.split(':').map(Number);
    const pageEl = word.closest('.mu-page'), p = +pageEl.dataset.page;
    const lineEl = word.closest('.mu-line');
    const lineNo = [...pageEl.querySelectorAll('.mu-text .mu-line')].indexOf(lineEl) + 1;
    popFor = { s, a, p };
    selected = s + ':' + a;
    paintMarks();
    $('muPopTitle').textContent = t('muAyahOf', { surah: sname(s), a });
    // the page third this ayah sits in (lines 1–5, 6–10 or 11–15), as the looper splits it
    pageData.get(p).then(d => {
      const third = THIRDS.findIndex(([x, y]) => lineNo >= x && lineNo <= y);
      const ls = d.words.filter(w => w.s === s && w.line >= THIRDS[third][0] && w.line <= THIRDS[third][1]).map(w => w.line);
      if (!popFor || popFor.p !== p) return;
      popFor.third = third; popFor.l1 = Math.min(...ls); popFor.l2 = Math.max(...ls);
      $('muActThirdText').textContent = t('muLoopThird', { a: popFor.l1, b: popFor.l2 });
      $('muActThird').hidden = !isFinite(popFor.l1) || p <= 2;
    });
    $('muActThird').hidden = true;
    $('muActLooper').href = '#';
    looperLink(s).then(h => { if (popFor && popFor.s === s) $('muActLooper').href = h; });
    pop.hidden = false;
    // place it by the word (phones: CSS turns it into a sheet above the player)
    const r = word.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    let x = r.left + r.width / 2 - w / 2, y = r.bottom + 10;
    if (y + h > window.innerHeight - 90) y = r.top - h - 10;
    pop.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, x)) + 'px';
    pop.style.top = Math.max(12, y) + 'px';
    $('muActPlay').focus({ preventScroll: true });
  }
  function closePop() {
    if (pop.hidden) return;
    pop.hidden = true; popFor = null; selected = null; paintMarks();
  }

  // The looper keys cuts by the library's surah title, so link with that exact title
  let libNames = null;
  function looperLink(s) {
    if (!libNames) libNames = getJSON('https://api.alquran.cloud/v1/surah').then(d => {
      const m = {}; (d.data || []).forEach(x => { const n = intIn(x.number, 1, 114); if (n) m[n] = { en: String(x.englishName || '').slice(0, 40), ar: String(x.name || '').replace(/^سُورَةُ\s*/, '').slice(0, 30) }; });
      return m;
    }).catch(() => { libNames = null; return {}; });
    return libNames.then(m => {
      const rk = $('muReciter').value, n = m[s] || { en: chapter(s).en, ar: chapter(s).ar };
      const q = new URLSearchParams({ audio: window.AL_SAVED.audioFor(rk, s), title: n.en, reciter: t('rec_' + rk), rk, ar: n.ar, n: s });
      return 'index.html?' + q.toString();
    });
  }

  // ---------------------------------------------------------------- listening
  const audio = new Audio();
  audio.preload = 'none';
  let cur = null;                                       // { rk, s, tm } of the loaded recording
  let loop = null;                                      // { from, to, label } in seconds
  let pending = 0;                                       // guards against overlapping requests
  const playing = () => !audio.paused && !audio.ended;

  function toast(msg) {
    const box = $('muToast');
    $('muToastText').textContent = msg;
    box.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => box.classList.remove('show'), 5200);
  }
  function seek(sec) {
    if (audio.readyState >= 1) audio.currentTime = sec;
    else audio.addEventListener('loadedmetadata', () => { audio.currentTime = sec; }, { once: true });
  }
  function busy(on) { $('muPlay').setAttribute('aria-busy', on ? 'true' : 'false'); $('muPlay').querySelector('i').className = on ? 'ph ph-circle-notch' : (playing() ? 'ph-fill ph-pause' : 'ph-fill ph-play'); }

  async function playFrom(s, a, newLoop) {
    const ticket = ++pending;
    const rk = $('muReciter').value;
    busy(true);
    let tm;
    try { tm = await window.AL_SPLIT.timings(rk, s); }
    catch (e) {
      busy(false);
      if (ticket === pending) toast(t(e && e.message === 'mismatch' ? 'muMismatch' : 'muAudioFail'));
      return;
    }
    if (ticket !== pending) return;
    const v = tm.verses.find(x => x.n === a) || tm.verses[0];
    if (!cur || cur.rk !== rk || cur.s !== s || audio.src !== tm.audioUrl) { audio.src = tm.audioUrl; }
    cur = { rk, s, tm };
    setLoop(newLoop || null);
    seek(v.from / 1000);
    try { await audio.play(); } catch (e) { busy(false); if (e && e.name !== 'AbortError') toast(t('muAudioFail')); return; }
    busy(false);
    mediaSession();
  }

  function setLoop(l) {
    loop = l;
    loopKeys = new Set(l ? l.keys : []);
    $('muLoopChip').hidden = !l;
    if (l) $('muLoopText').textContent = l.label;
    paintMarks();
  }

  // follow the recitation: mark the ayah, turn the page, keep loops tight
  let raf = 0;
  function tick() {
    raf = 0;
    if (!cur || !playing()) return;
    const now = audio.currentTime;
    if (loop && now >= loop.to - 0.03) { audio.currentTime = loop.from; }
    const ms = audio.currentTime * 1000;
    const v = cur.tm.verses.find(x => ms >= x.from && ms < x.to) || null;
    const k = v ? cur.s + ':' + v.n : null;
    if (k !== reciting) { reciting = k; paintMarks(); paintNow(); if (k) follow(cur.s, v.n); }
    raf = requestAnimationFrame(tick);
  }
  async function follow(s, a) {
    let p = ayahPage.get(s + ':' + a);
    if (!p) { try { p = await pageOf(s, a); } catch (e) { return; } }
    if (p && !shown().includes(p) && reciting === s + ':' + a) go(p, { keepPop: true });
  }
  audio.addEventListener('play', () => { busy(false); if (!raf) raf = requestAnimationFrame(tick); paintNow(); });
  audio.addEventListener('pause', () => { busy(false); paintNow(); });
  audio.addEventListener('ended', () => {
    // carry on into the next surah, like reading on
    if (cur && !loop && cur.s < 114) playFrom(cur.s + 1, 1);
    else { reciting = null; paintMarks(); busy(false); paintNow(); }
  });
  audio.addEventListener('error', () => { if (audio.getAttribute('src')) { busy(false); toast(t('muAudioFail')); } });

  function paintNow() {
    const rk = $('muReciter').value;
    if (cur && reciting) {
      const [s, a] = reciting.split(':').map(Number);
      $('muNow').textContent = t('muAyahOf', { surah: sname(s), a });
    } else {
      const d = pageData.get(shown()[0]);
      $('muNow').textContent = t('muListenPage', { n: shown()[0] });
      if (d) d.then(x => { if (!playing() && !reciting) $('muNow').textContent = t('muListenFrom', { surah: sname(x.words[0].s), a: x.words[0].a }); }).catch(() => {});
    }
    $('muNowSub').textContent = t('rec_' + rk);
    const b = $('muPlay');
    b.querySelector('i').className = playing() ? 'ph-fill ph-pause' : 'ph-fill ph-play';
    b.setAttribute('aria-label', t(playing() ? 'muPause' : 'muPlay'));
  }

  function mediaSession() {
    if (!('mediaSession' in navigator) || !cur) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: chapter(cur.s).en + ' · ' + chapter(cur.s).ar, artist: t('rec_' + cur.rk), album: 'Ayah Looper' });
    } catch (e) {}
  }

  // ---------------------------------------------------------------- wiring
  function wire() {
    const spread = $('muSpread');
    spread.addEventListener('click', (e) => {
      const w = e.target.closest('.mu-w');
      if (!w) { closePop(); return; }
      e.stopPropagation();
      openPop(w);
    });
    spread.addEventListener('keydown', (e) => {
      const w = e.target.closest && e.target.closest('.mu-w.end');
      if (w && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openPop(w); }
    });
    spread.addEventListener('mouseover', (e) => {
      const w = e.target.closest('.mu-w'); const k = w ? w.dataset.k : null;
      if (k !== hoverK) { hoverK = k; paintMarks(); }
    });
    spread.addEventListener('mouseleave', () => { if (hoverK) { hoverK = null; paintMarks(); } });

    // swipe: like turning an Arabic book, a swipe to the right brings the next page
    let sx = null, sy = 0;
    spread.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
    spread.addEventListener('pointerup', (e) => {
      if (sx == null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) { closePop(); dx > 0 ? next() : prev(); }
    });
    spread.addEventListener('pointercancel', () => { sx = null; });

    $('muNext').addEventListener('click', next);
    $('muPrev').addEventListener('click', prev);
    document.addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input, select, textarea, .modal-overlay.show')) return;
      if (e.key === 'Escape') { closePop(); return; }
      if (e.key === 'ArrowLeft' || e.key === 'PageDown') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowRight' || e.key === 'PageUp') { e.preventDefault(); prev(); }
    });
    document.addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('.mu-w')) closePop(); });
    spreadMQ.addEventListener('change', () => go(page));

    // ayah menu
    $('muPopClose').addEventListener('click', closePop);
    $('muActPlay').addEventListener('click', () => { const f = popFor; closePop(); if (f) playFrom(f.s, f.a); });
    $('muActLoop').addEventListener('click', async () => {
      const f = popFor; closePop(); if (!f) return;
      try {
        const tm = await window.AL_SPLIT.timings($('muReciter').value, f.s);
        const v = tm.verses.find(x => x.n === f.a); if (!v) return;
        playFrom(f.s, f.a, { from: v.from / 1000, to: v.to / 1000, keys: [f.s + ':' + f.a], label: t('muLoopingAyah', { surah: sname(f.s), a: f.a }) });
      } catch (e) { toast(t(e && e.message === 'mismatch' ? 'muMismatch' : 'muAudioFail')); }
    });
    $('muActThird').addEventListener('click', async () => {
      const f = popFor; closePop(); if (!f || f.third == null) return;
      busy(true);
      try {
        const parts = await window.AL_SPLIT.pageParts($('muReciter').value, f.s);
        const part = parts.find(x => x.page === f.p && THIRDS[f.third][0] <= x.l1 && x.l1 <= THIRDS[f.third][1]);
        if (!part) { busy(false); toast(t('muAudioFail')); return; }
        const keys = []; for (let a = part.a1; a <= part.a2; a++) keys.push(f.s + ':' + a);
        playFrom(f.s, part.a1, { from: part.start, to: part.end, keys, label: t('muLoopingThird', { a: f.l1, b: f.l2, p: f.p }) });
      } catch (e) { busy(false); toast(t(e && e.message === 'mismatch' ? 'muMismatch' : 'muAudioFail')); }
    });

    // player
    $('muPlay').addEventListener('click', async () => {
      if (playing()) { audio.pause(); return; }
      if (cur && audio.getAttribute('src') && audio.currentTime > 0 && cur.rk === $('muReciter').value) { audio.play().catch(() => {}); return; }
      try { const d = await loadPage(shown()[0]); playFrom(d.words[0].s, d.words[0].a); } catch (e) { toast(t('muAudioFail')); }
    });
    $('muLoopChip').addEventListener('click', () => setLoop(null));
    const sel = $('muReciter');
    window.AL_SAVED.RECITERS.forEach(r => { const o = el('option', null, t('rec_' + r.rk)); o.value = r.rk; sel.append(o); });
    const OLD = { mishaari_raashid_al_3afaasee: 'alafasy', 'muhammad_siddeeq_al-minshaawee': 'minshawi', 'mahmood_khaleel_al-husaree': 'husary' };
    const savedRk = OLD[store.get('ayah_reciter')] || store.get('ayah_reciter');
    if (savedRk && window.AL_SAVED.RECITERS.some(r => r.rk === savedRk)) sel.value = savedRk;
    sel.addEventListener('change', () => {
      store.set('ayah_reciter', sel.value);
      const was = playing() && reciting;
      setLoop(null);
      if (was) { const [s, a] = reciting.split(':').map(Number); playFrom(s, a); }
      else { audio.pause(); cur = null; reciting = null; paintMarks(); paintNow(); }
    });

    // tone
    const tone = () => {
      const night = store.get('ayah_mushaf_tone') === 'night';
      document.body.classList.toggle('mu-night', night);
      $('muTone').querySelector('i').className = night ? 'ph ph-sun' : 'ph ph-moon';
      $('muTone').setAttribute('aria-label', t(night ? 'muPaper' : 'muNight'));
      $('muTone').setAttribute('title', t(night ? 'muPaper' : 'muNight'));
    };
    $('muTone').addEventListener('click', () => { store.set('ayah_mushaf_tone', store.get('ayah_mushaf_tone') === 'night' ? 'paper' : 'night'); tone(); });
    tone();

    // go to
    const modal = $('muGoModal');
    const openGo = () => { fillGo(); modal.classList.add('show'); setTimeout(() => $('muSurahSearch').focus(), 60); };
    const closeGo = () => { modal.classList.remove('show'); $('muWhere').focus(); };
    $('muWhere').addEventListener('click', openGo);
    $('muGoClose').addEventListener('click', closeGo);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeGo(); });
    modal.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeGo(); });
    modal.querySelectorAll('.mu-tab').forEach(tab => tab.addEventListener('click', () => {
      modal.querySelectorAll('.mu-tab').forEach(x => x.setAttribute('aria-selected', String(x === tab)));
      modal.querySelectorAll('.mu-panel').forEach(pn => { pn.hidden = pn.dataset.panel !== tab.dataset.tab; });
      if (tab.dataset.tab === 'page') { $('muPageInput').value = shown()[0]; $('muPageInput').select(); }
    }));
    $('muSurahSearch').addEventListener('input', fillGo);
    $('muSurahList').addEventListener('click', (e) => { const b = e.target.closest('button[data-s]'); if (b) { modal.classList.remove('show'); go(chapter(+b.dataset.s).page); } });
    $('muJuzGrid').addEventListener('click', (e) => { const b = e.target.closest('button[data-p]'); if (b) { modal.classList.remove('show'); go(+b.dataset.p); } });
    $('muPageForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const p = intIn($('muPageInput').value, 1, LAST);
      if (p) { modal.classList.remove('show'); go(p); }
    });

    window.addEventListener('ayah:lang', () => {
      [...sel.options].forEach(o => { o.textContent = t('rec_' + o.value); });
      tone(); paintWhere(); paintNow();
      if (loop) $('muLoopText').textContent = loop.label;
      built.forEach((pg, p) => pg.setAttribute('aria-label', t('muPage', { n: p })));
    });
  }

  function fillGo() {
    const q = $('muSurahSearch').value.trim().toLowerCase().replace(/[^a-z0-9\u0600-\u06ff ]/g, '');
    const list = $('muSurahList'); list.textContent = '';
    const here = pageData.get(shown()[0]);
    let curS = null;
    for (let s = 1; s <= 114; s++) {
      const c = chapter(s);
      if (q && !(String(s) === q || c.en.toLowerCase().replace(/[^a-z0-9 ]/g, '').includes(q) || c.ar.includes(q) || c.meaning.toLowerCase().includes(q))) continue;
      const li = el('li'), b = el('button'); b.type = 'button'; b.dataset.s = s;
      const nm = el('span', 'nm'); nm.append(el('b', null, c.en), el('small', null, [c.meaning, t('muPage', { n: c.page })].filter(Boolean).join(' · ')));
      b.append(el('span', 'n', s), nm, el('span', 'ar arabic', c.ar));
      li.append(b); list.append(li);
    }
    if (here) here.then(d => { curS = mainSurah(d); const b = list.querySelector(`button[data-s="${curS}"]`); if (b) b.setAttribute('aria-current', 'true'); }).catch(() => {});
    const grid = $('muJuzGrid');
    if (!grid.children.length) JUZ.forEach((p, i) => {
      const b = el('button'); b.type = 'button'; b.dataset.p = p;
      b.append(el('span', null, i + 1), el('small', null, t('muPage', { n: p })));
      grid.append(b);
    });
    const p0 = shown()[0];
    grid.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', String(p0 >= JUZ[i] && (i === 29 || p0 < JUZ[i + 1]))));
  }

  // ---------------------------------------------------------------- start
  async function start() {
    wire();
    const q = new URLSearchParams(location.search);
    let p = intIn(q.get('page'), 1, LAST) || intIn(store.get('ayah_mushaf_page'), 1, LAST) || 1;
    try { await loadChapters(); } catch (e) { console.error('chapters', e); }
    const s = intIn(q.get('surah'), 1, 114);
    if (s) {
      const a = intIn(q.get('ayah'), 1, 286);
      p = chapter(s).page;
      if (a) { try { p = (await pageOf(s, a)) || p; } catch (e) {} }
    }
    go(p);
    paintNow();
    window.AL_I18N.apply();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
