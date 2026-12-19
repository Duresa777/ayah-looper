/*! Ayah Looper — © 2026 Duresa Haji. All rights reserved. https://ayahloop.com — see LICENSE */
/* =========================================================
   The Madinah Mushaf — classic 15-line print (King Fahd Complex, 1405 H)
   Pages are drawn with the Complex's own page fonts (one font per page),
   word by word on the exact printed line, from Quran.com's data.
   The same line data drives "Split into Mushaf pages", so what you read
   here and the parts you loop in the player always agree.
   ========================================================= */
(() => {
  const $ = (id) => document.getElementById(id);
  const M = window.AL_MUSHAF;
  const { t, LAST, JUZ, THIRDS, store, intIn, el, getJSON, chapter, sname, mainSurah, loadChapters, loadPage, loadFont, pageOf, buildPage, fit, built, pageData, ayahPage } = M;

  // ---------------------------------------------------------------- turning pages
  const spreadMQ = window.matchMedia('(min-width: 1100px) and (orientation: landscape)');
  let page = 1;
  const shown = () => {
    if (!spreadMQ.matches) return [page];
    const first = page % 2 ? page : page - 1;           // odd pages sit on the right, as in the printed Mushaf
    return first + 1 <= LAST ? [first, first + 1] : [first];
  };
  const step = () => (spreadMQ.matches ? 2 : 1);

  M.onPageReady = (pg) => paintMarks(pg);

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
    const ahead = window.AL_PERF && window.AL_PERF.lite ? [want[want.length - 1] + 1] : [want[want.length - 1] + 1, want[want.length - 1] + 2, want[0] - 1];
    ahead.forEach(n => {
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
  audio.addEventListener('play', () => document.body.classList.add('mu-playing'));
  audio.addEventListener('pause', () => document.body.classList.remove('mu-playing'));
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

    $('muFull').addEventListener('click', () => M.setFocus(!M.inFocus()));
    $('muNext').addEventListener('click', next);
    $('muPrev').addEventListener('click', prev);
    document.addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input, select, textarea, .modal-overlay.show')) return;
      if (e.key === 'Escape') { if (!pop.hidden) closePop(); else if (M.inFocus()) M.setFocus(false); return; }
      if (e.key === 'ArrowLeft' || e.key === 'PageDown') { e.preventDefault(); next(); }
      else if (e.key === 'ArrowRight' || e.key === 'PageUp') { e.preventDefault(); prev(); }
    });
    document.addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('.mu-w')) closePop(); });
    spreadMQ.addEventListener('change', () => go(page));
    window.addEventListener('resize', () => built.forEach((pg, q) => { if (pg.isConnected && !pg.querySelector('.mu-text.loading')) fit(pg, q); }));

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
    $('muSurahList').addEventListener('click', (e) => { const b = e.target.closest('button[data-s]'); if (b) { modal.classList.remove('show'); const s = +b.dataset.s; go(chapter(s).page); pageOf(s, 1).then(q => { if (q && q !== chapter(s).page) go(q); }).catch(() => {}); } });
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
      try { p = (await pageOf(s, 1)) || p; } catch (e) {}
      if (a) { try { p = (await pageOf(s, a)) || p; } catch (e) {} }
    }
    go(p);
    paintNow();
    window.AL_I18N.apply();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
