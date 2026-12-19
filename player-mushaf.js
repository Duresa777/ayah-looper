/*! Ayah Looper — © 2026 Duresa Haji. All rights reserved. https://ayahloop.com — see LICENSE */
/* =========================================================
   The Mushaf inside the player.
   "Mushaf" opens the page you're looping; the player folds into a floating
   star medallion (ring = progress of this repeat). The loop is washed in gold,
   the ayah being recited is deeper, and the word being recited glows
   (Word / Ayah / Off). After a split, tabs in the page margin mark parts 1–2–3.
   ========================================================= */
(() => {
  const M = window.AL_MUSHAF, S = window.AL_SAVED, SP = window.AL_SPLIT;
  if (!M || !S || !SP) return;
  const { t, store, el, STAR, THIRDS, chapter, sname, mainSurah, loadChapters, loadPage, loadFont, pageOf, buildPage, fit, built, pageData, ayahPage } = M;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const rec = S.findRecording(params.get('audio'));
  const openBtn = $('openMushafBtn');
  if (!rec || !openBtn) return;                       // only our reciters' recordings have a Mushaf to show
  const L = () => window.AL_LOOP;
  const video = $('quranVideo');
  openBtn.hidden = false;

  // ---------------------------------------------------------------- the view
  const view = el('section', 'pm-view');
  view.id = 'pmView';
  view.hidden = true;
  view.innerHTML = `
    <div class="pm-bar">
      <button type="button" class="pm-back" id="pmBack"><i class="ph ph-arrow-left"></i><span data-i18n="pmBack"></span></button>
      <div class="pm-where"><span class="pm-where-ar arabic" id="pmWhereAr"></span><span class="pm-where-meta"><strong id="pmWhereName"></strong><span id="pmWhereMeta"></span></span></div>
      <div class="pm-tools">
        <button type="button" class="mu-icon" id="pmFull"><i class="ph ph-arrows-out"></i></button>
        <button type="button" class="pm-chip" id="pmHl"><i class="ph ph-highlighter-circle"></i><span id="pmHlText"></span></button>
        <button type="button" class="mu-icon" id="pmTone"><i class="ph ph-moon"></i></button>
      </div>
    </div>
    <p class="pm-note" id="pmNote" hidden></p>
    <div class="pm-stage">
      <button type="button" class="mu-turn" id="pmNext"><i class="ph ph-caret-left"></i></button>
      <div class="pm-spread" id="pmSpread" dir="rtl"></div>
      <button type="button" class="mu-turn" id="pmPrev"><i class="ph ph-caret-right"></i></button>
    </div>`;
  document.querySelector('.main-content').prepend(view);

  // the floating medallion
  const orb = el('div', 'pm-orb');
  orb.id = 'pmOrb';
  orb.hidden = true;
  orb.innerHTML = `
    <div class="pm-orb-panel" id="pmPanel" hidden>
      <label class="pm-row"><span data-i18n="repeatEach"></span><select id="pmRepeat"></select><span class="pm-dim" data-i18n="repeatThenNext"></span></label>
      <div class="pm-row"><span data-i18n="pauseText"></span>
        <span class="pm-stepper"><button type="button" id="pmDelayDown" aria-label="−"><i class="ph ph-minus"></i></button><output id="pmDelay"></output><button type="button" id="pmDelayUp" aria-label="+"><i class="ph ph-plus"></i></button></span></div>
      <div class="pm-row pm-row-btns">
        <button type="button" class="action-btn" id="pmSpeed"><i class="ph-bold ph-gauge"></i><span id="pmSpeedText"></span></button>
        <button type="button" class="action-btn" id="pmLoop"><i class="ph-bold ph-repeat"></i><span id="pmLoopText"></span></button>
      </div>
    </div>
    <div class="pm-orb-body">
      <button type="button" class="pm-orb-star" id="pmPlay">
        <svg viewBox="0 0 56 56" aria-hidden="true"><circle class="trk" cx="28" cy="28" r="25"/><circle class="prg" id="pmRing" cx="28" cy="28" r="25" pathLength="100"/></svg>
        <span class="pm-star">${STAR}</span><i class="ph-fill ph-play" id="pmPlayIcon"></i>
      </button>
      <button type="button" class="pm-orb-info" id="pmInfo" aria-expanded="false" aria-controls="pmPanel"><strong id="pmTitle"></strong><span id="pmSub"></span></button>
      <button type="button" class="pm-orb-step" id="pmPrevPart"><i class="ph-fill ph-skip-back"></i></button>
      <button type="button" class="pm-orb-step" id="pmNextPart"><i class="ph-fill ph-skip-forward"></i></button>
    </div>`;
  document.body.append(orb);

  // ---------------------------------------------------------------- timings for this recording
  // Highlighting needs the recording Quran.com timed; the library's older recordings of the first
  // three reciters (and your own files) have none.
  let tm = null, tmState = 'none';
  async function loadTimings() {
    if (!rec.timed) { tmState = 'untimed'; paintNote(); return; }
    tmState = 'loading';
    try { tm = await SP.timings(rec.rk, rec.n); tmState = 'ok'; }
    catch (e) { tm = null; tmState = e && e.message === 'mismatch' ? 'mismatch' : 'failed'; }
    paintNote();
    lastKey = ''; tick(true);
  }
  function paintNote() {
    const n = $('pmNote');
    const key = { untimed: 'pmNoTimings', mismatch: 'muMismatch', failed: 'muAudioFail' }[tmState];
    n.hidden = !key;
    if (key) n.textContent = t(key);
    $('pmHl').hidden = tmState !== 'ok';
  }
  const verseAt = (ms) => tm && tm.verses.find(v => ms >= v.from && ms < v.to);
  function wordAt(v, ms) {
    let best = 0;
    for (const p in v.seg) { const [a, b] = v.seg[p]; if (ms >= a && ms < b) return +p; if (ms >= a && (!best || +p > best)) best = +p; }
    return best;
  }

  // ---------------------------------------------------------------- pages
  const spreadMQ = window.matchMedia('(min-width: 1100px) and (orientation: landscape)');
  let page = 1;
  const shown = () => {
    if (!spreadMQ.matches) return [page];
    const first = page % 2 ? page : page - 1;
    return first + 1 <= 604 ? [first, first + 1] : [first];
  };
  function go(p) {
    page = Math.max(1, Math.min(604, Math.round(p) || 1));
    const spread = $('pmSpread'), want = shown();
    const have = [...spread.querySelectorAll('.mu-page')].map(n => +n.dataset.page);
    if (want.join() !== have.join()) {
      spread.textContent = '';
      want.forEach((q, i) => {
        const wrap = el('div', 'pm-pagewrap' + (want.length === 2 ? (i === 0 ? ' side-r' : ' side-l') : ' side-r'));
        wrap.append(buildPage(q), el('div', 'pm-ribbons'));
        spread.append(wrap);
      });
      spread.classList.toggle('two', want.length === 2);
      want.forEach(q => { const pg = built.get(q); if (pg && !pg.querySelector('.mu-text.loading')) { fit(pg, q); afterPage(pg); } });
    }
    $('pmPrev').disabled = want[0] <= 1;
    $('pmNext').disabled = want[want.length - 1] >= 604;
    paintWhere();
    (window.AL_PERF && window.AL_PERF.lite ? [want[want.length - 1] + 1] : [want[want.length - 1] + 1, want[0] - 1]).forEach(n => { if (n >= 1 && n <= 604) { loadPage(n).catch(() => {}); loadFont(n).catch(() => {}); } });
  }
  const step = () => (spreadMQ.matches ? 2 : 1);
  async function paintWhere() {
    const p = shown()[0];
    let s = rec.n, juz = 0;
    try { const d = await loadPage(p); s = mainSurah(d); juz = d.juz; } catch (e) {}
    if (p !== shown()[0]) return;
    $('pmWhereAr').textContent = chapter(s).ar;
    $('pmWhereName').textContent = sname(s);
    $('pmWhereMeta').textContent = [t('muPage', { n: shown().join('–') }), juz ? t('muJuz', { n: juz }) : null].filter(Boolean).join(' · ');
  }
  M.onPageReady = (pg) => afterPage(pg);
  function afterPage(pg) { if (!view.hidden && pg.isConnected) { lastKey = ''; tick(true); ribbons(); } }

  // ---------------------------------------------------------------- margin ribbons (split parts)
  function ribbons() {
    const list = L() ? L().slices() : [];
    const act = activeIndexes();
    $('pmSpread').querySelectorAll('.pm-pagewrap').forEach(wrap => {
      const pg = wrap.querySelector('.mu-page'), box = wrap.querySelector('.pm-ribbons');
      box.textContent = '';
      const p = +pg.dataset.page;
      const lines = pg.querySelectorAll('.mu-text .mu-line');
      if (lines.length < 15 || pg.querySelector('.mu-text.loading')) return;
      const wr = wrap.getBoundingClientRect(), pr = pg.getBoundingClientRect();
      const rw = Math.max(15, Math.min(24, pr.width * 0.05));
      const x = wrap.classList.contains('side-l') ? pr.left - wr.left + pr.width * 0.004 : pr.right - wr.left - rw - pr.width * 0.004;
      list.forEach((sl, i) => {
        if (sl.page !== p || !sl.l1 || !sl.l2) return;
        const a = lines[sl.l1 - 1].getBoundingClientRect(), b = lines[sl.l2 - 1].getBoundingClientRect();
        const r = el('button', 'pm-ribbon' + (act.has(i) ? ' on' : ''), String(sl.part || i + 1));
        r.type = 'button';
        r.dataset.i = i;
        r.style.left = x + 'px';
        r.style.width = rw + 'px';
        r.style.top = (a.top - wr.top + 2) + 'px';
        r.style.height = Math.max(18, b.bottom - a.top - 4) + 'px';
        r.setAttribute('aria-label', t('pmPart', { page: p, part: sl.part || i + 1 }));
        r.setAttribute('aria-pressed', String(act.has(i)));
        box.append(r);
      });
    });
  }
  function activeIndexes() {
    const lp = L(); const set = new Set();
    if (!lp || !lp.looping()) return set;
    const rg = lp.range();
    if (rg) { for (let i = rg.from; i <= rg.to; i++) set.add(i); } else set.add(lp.index());
    return set;
  }

  // ---------------------------------------------------------------- highlighting
  let mode = ['word', 'ayah', 'off'].includes(store.get('ayah_hl_mode')) ? store.get('ayah_hl_mode') : 'word';
  function paintMode() {
    view.classList.remove('hl-word', 'hl-ayah', 'hl-off');
    view.classList.add('hl-' + mode);
    $('pmHlText').textContent = t({ word: 'pmHlWord', ayah: 'pmHlAyah', off: 'pmHlOff' }[mode]);
    $('pmHl').setAttribute('aria-label', $('pmHlText').textContent);
  }
  let lastKey = '', lastAyah = null;
  function tick(force) {
    if (view.hidden) return;
    const ms = video.currentTime * 1000;
    const act = L() && L().looping() ? L().active() : null;
    const v = verseAt(ms);
    const ayahK = v ? rec.n + ':' + v.n : null;
    const word = v ? wordAt(v, ms) : 0;
    const loopK = act ? Math.round(act.start * 1000) + '-' + Math.round(act.end * 1000) : '';
    const key = [ayahK, word, loopK].join('|');
    if (key !== lastKey || force) {
      lastKey = key;
      const inLoop = loopWords(act);
      $('pmSpread').querySelectorAll('.mu-w').forEach(w => {
        const k = w.dataset.k;
        w.classList.toggle('now', k === ayahK);
        w.classList.toggle('wnow', k === ayahK && word && +w.dataset.p === word);
        w.classList.toggle('lp', inLoop(k, +w.dataset.p, w.classList.contains('end')));
      });
    }
    // follow the recitation onto the next page
    if (ayahK && ayahK !== lastAyah) { lastAyah = ayahK; follow(rec.n, v.n); }
    paintOrb();
  }
  // which words a loop covers: by word timing, so a part cut mid-ayah is washed exactly
  function loopWords(act) {
    if (!act || !tm) return () => false;
    const a = act.start * 1000, b = act.end * 1000;
    const keys = new Map();
    tm.verses.forEach(v => {
      if (v.to <= a + 40 || v.from >= b - 40) return;
      const whole = v.from >= a - 40 && v.to <= b + 120;
      keys.set(rec.n + ':' + v.n, { v, whole });
    });
    return (k, p, isEnd) => {
      const e = keys.get(k); if (!e) return false;
      if (e.whole) return true;
      if (isEnd) return e.v.to <= b + 120;
      const sg = e.v.seg[p];
      return sg ? sg[0] >= a - 40 && sg[0] < b - 40 : false;
    };
  }
  async function follow(s, a) {
    let p = ayahPage.get(s + ':' + a);
    if (!p) { try { p = await pageOf(s, a); } catch (e) { return; } }
    if (p && !shown().includes(p) && lastAyah === s + ':' + a) go(p);
  }
  let raf = 0;
  const loop = () => { raf = 0; tick(false); if (!view.hidden && !video.paused) raf = requestAnimationFrame(loop); };
  const kick = () => { if (!raf && !view.hidden) raf = requestAnimationFrame(loop); };
  video.addEventListener('play', kick);
  video.addEventListener('seeked', () => tick(true));
  video.addEventListener('pause', () => { tick(true); paintOrb(); });

  // where to open: the part being looped, else the ayah playing, else the surah's first page
  async function startPage() {
    const lp = L(), act = lp && lp.looping() ? lp.active() : null;
    const list = lp ? lp.slices() : [];
    const sl = act && lp.range() ? list[lp.range().from] : (act ? list[lp.index()] : null);
    if (sl && sl.page) return sl.page;
    const ms = (act ? act.start : video.currentTime) * 1000 + 30;
    const v = verseAt(ms);
    if (v) { try { return (await pageOf(rec.n, v.n)) || chapter(rec.n).page; } catch (e) {} }
    try { return (await pageOf(rec.n, 1)) || chapter(rec.n).page; } catch (e) { return chapter(rec.n).page; }
  }

  // ---------------------------------------------------------------- the medallion
  function partLabel(sl) {
    if (!sl) return '';
    if (sl.page) return t('pmPart', { page: sl.page, part: sl.part || '' });
    if (sl.a1) return sl.a1 === sl.a2 || !sl.a2 ? t('pmAyah', { a: sl.a1 }) : t('pmAyahs', { a: sl.a1, b: sl.a2 });
    return t('pmCut', { n: sl.id });
  }
  let lastOrbState = '';
  const setText = (id, v) => { const n = $(id); if (n.textContent !== v) n.textContent = v; };
  function paintOrb() {
    if (orb.hidden) return;
    const lp = L(); if (!lp) return;
    const looping = lp.looping(), act = looping ? lp.active() : null, list = lp.slices();
    let title, sub;
    if (looping && act) {
      const rg = lp.range();
      title = rg ? [partLabel(list[rg.from]), partLabel(list[rg.to])].filter(Boolean).join(' → ') : (act.id === 'Remaining' ? t('pmRest') : partLabel(list[lp.index()]));
      const sl = rg ? null : list[lp.index()];
      const r = lp.repeats();
      sub = [sl && sl.page && sl.a1 ? t('pmAyahs', { a: sl.a1, b: sl.a2 }) : null,
             r.target ? t('repeatOf', { n: Math.min(r.done + 1, r.target), m: r.target }) : t('pmRepeating')].filter(Boolean).join(' · ');
    } else {
      const v = verseAt(video.currentTime * 1000 + 1);
      title = v ? t('muAyahOf', { surah: sname(rec.n), a: v.n }) : sname(rec.n);
      sub = t('pmNotLooping');
    }
    setText('pmTitle', title);
    setText('pmSub', sub);
    // ring: how far through this repeat (or the recitation, when not looping)
    const a = act ? act.start : 0, b = act ? act.end : (video.duration || 1);
    const prog = Math.max(0, Math.min(1, (video.currentTime - a) / Math.max(0.01, b - a)));
    $('pmRing').style.strokeDashoffset = String(100 - prog * 100);
    const state = [video.paused, lp.canPrev(), lp.canNext(), looping].join();
    if (state !== lastOrbState) {
      lastOrbState = state;
      $('pmPlayIcon').className = video.paused ? 'ph-fill ph-play' : 'ph-fill ph-pause';
      $('pmPlay').setAttribute('aria-label', t(video.paused ? 'muPlay' : 'muPause'));
      $('pmPrevPart').disabled = !lp.canPrev();
      $('pmNextPart').disabled = !lp.canNext();
      orb.classList.toggle('is-looping', looping);
      paintPanel();
    }
  }
  function paintPanel() {
    const lp = L(); if (!lp || $('pmPanel').hidden) return;
    $('pmDelay').textContent = t('pmSeconds', { s: lp.delay() });
    $('pmSpeedText').textContent = t('speedLabel', { n: lp.speed() });
    $('pmLoopText').textContent = t(lp.looping() ? 'stopLooping' : 'startLooping');
    $('pmRepeat').value = lp.repeats().target;
  }
  function fillRepeat() {
    const sel = $('pmRepeat'); sel.textContent = '';
    (L() ? L().choices : [0]).forEach(n => { const o = el('option', null, n ? String(n) : t('repeatForever')); o.value = n; sel.append(o); });
    if (L()) sel.value = L().repeats().target;
  }

  // drag the medallion to any corner
  const ANCHORS = ['bc', 'bl', 'br', 'tr', 'tl'];
  let anchor = ANCHORS.includes(store.get('ayah_orb_pos')) ? store.get('ayah_orb_pos') : 'bc';
  const placeOrb = () => { ANCHORS.forEach(a => orb.classList.toggle('at-' + a, a === anchor)); orb.style.left = orb.style.top = ''; orb.style.transform = ''; };
  (() => {
    let sx = 0, sy = 0, dragging = false, moved = false, rect = null;
    orb.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, select, .pm-orb-panel')) return;
      dragging = true; moved = false; sx = e.clientX; sy = e.clientY; rect = orb.getBoundingClientRect();
      orb.setPointerCapture(e.pointerId);
    });
    orb.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      moved = true; orb.classList.add('dragging');
      orb.style.transform = `translate(${dx}px, ${dy}px)`;
    });
    const end = (e) => {
      if (!dragging) return; dragging = false; orb.classList.remove('dragging');
      if (!moved) { orb.style.transform = ''; return; }
      const cx = rect.left + rect.width / 2 + (e.clientX - sx), cy = rect.top + rect.height / 2 + (e.clientY - sy);
      const W = window.innerWidth, H = window.innerHeight;
      const top = cy < H / 2;
      anchor = top ? (cx < W / 2 ? 'tl' : 'tr') : (cx < W / 3 ? 'bl' : cx > W * 2 / 3 ? 'br' : 'bc');
      store.set('ayah_orb_pos', anchor); placeOrb();
    };
    orb.addEventListener('pointerup', end);
    orb.addEventListener('pointercancel', end);
  })();

  // ---------------------------------------------------------------- open / close
  function open() {
    view.hidden = false; orb.hidden = false;
    document.body.classList.add('pm-open');
    window.AL_I18N.apply();
    paintMode(); paintNote(); fillRepeat(); placeOrb();
    $('pmFull').setAttribute('aria-label', t('muFull'));
    loadChapters().catch(() => {}).then(async () => { go(await startPage()); tick(true); kick(); });
    if (tmState === 'none') loadTimings();
    window.scrollTo(0, 0);
    $('pmBack').focus({ preventScroll: true });
  }
  function close() {
    view.hidden = true; orb.hidden = true; $('pmPanel').hidden = true; $('pmInfo').setAttribute('aria-expanded', 'false');
    document.body.classList.remove('pm-open');
    if (M.inFocus()) M.setFocus(false);
    openBtn.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- wiring
  openBtn.addEventListener('click', open);
  $('pmBack').addEventListener('click', close);
  $('pmFull').addEventListener('click', () => M.setFocus(!M.inFocus()));
  $('pmNext').addEventListener('click', () => go(shown()[0] + step()));
  $('pmPrev').addEventListener('click', () => go(shown()[0] - step()));
  spreadMQ.addEventListener('change', () => { if (!view.hidden) go(page); });
  window.addEventListener('resize', () => {
    if (view.hidden) return;
    $('pmSpread').querySelectorAll('.mu-page').forEach(pg => { if (!pg.querySelector('.mu-text.loading')) fit(pg, +pg.dataset.page); });
    ribbons();
  });
  $('pmHl').addEventListener('click', () => { mode = { word: 'ayah', ayah: 'off', off: 'word' }[mode]; store.set('ayah_hl_mode', mode); paintMode(); });
  const tone = () => {
    const night = store.get('ayah_mushaf_tone') === 'night';
    view.classList.toggle('mu-night', night);
    $('pmTone').querySelector('i').className = night ? 'ph ph-sun' : 'ph ph-moon';
    $('pmTone').setAttribute('aria-label', t(night ? 'muPaper' : 'muNight'));
  };
  $('pmTone').addEventListener('click', () => { store.set('ayah_mushaf_tone', store.get('ayah_mushaf_tone') === 'night' ? 'paper' : 'night'); tone(); });
  tone();

  // tap a ribbon: loop that part. Tap an ayah: loop the part it's in (or play from it).
  $('pmSpread').addEventListener('click', (e) => {
    const r = e.target.closest('.pm-ribbon');
    if (r) { L().loopIndex(+r.dataset.i); return; }
    const w = e.target.closest('.mu-w');
    if (!w || !tm) return;
    const [s, a] = w.dataset.k.split(':').map(Number);
    if (s !== rec.n) return;
    const v = tm.verses.find(x => x.n === a); if (!v) return;
    const sg = w.dataset.p && v.seg[+w.dataset.p];
    const at = (sg ? sg[0] : v.from) / 1000 + 0.02;
    const list = L().slices();
    const i = list.findIndex(sl => at >= sl.start && at < sl.end);
    if (i >= 0) L().loopIndex(i);
    else { video.currentTime = v.from / 1000; video.play().catch(() => {}); }
  });
  // swipe like a book: right brings the next page
  (() => {
    let sx = null, sy = 0;
    const sp = $('pmSpread');
    sp.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { sx = e.clientX; sy = e.clientY; } });
    sp.addEventListener('pointerup', (e) => {
      if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) go(shown()[0] + (dx > 0 ? step() : -step()));
    });
  })();

  $('pmPlay').addEventListener('click', () => { L().playPause(); setTimeout(paintOrb, 50); });
  $('pmPrevPart').addEventListener('click', () => L().prev());
  $('pmNextPart').addEventListener('click', () => L().next());
  $('pmInfo').addEventListener('click', () => {
    const p = $('pmPanel'); p.hidden = !p.hidden; lastOrbState = '';
    $('pmInfo').setAttribute('aria-expanded', String(!p.hidden));
    paintPanel();
  });
  $('pmRepeat').addEventListener('change', () => { L().setRepeats(Number($('pmRepeat').value)); paintOrb(); });
  $('pmDelayDown').addEventListener('click', () => { L().setDelay(L().delay() - 0.5); paintPanel(); });
  $('pmDelayUp').addEventListener('click', () => { L().setDelay(L().delay() + 0.5); paintPanel(); });
  $('pmSpeed').addEventListener('click', () => { L().cycleSpeed(); paintPanel(); });
  $('pmLoop').addEventListener('click', () => { L().toggle(); setTimeout(() => { paintOrb(); ribbons(); }, 60); });

  window.addEventListener('ayah:active', async () => {
    if (view.hidden) return;
    lastKey = ''; ribbons();
    // a new part started: bring its page into view
    const p = await startPage();
    if (p && !shown().includes(p)) go(p);
    tick(true);
  });
  window.addEventListener('ayah:repeat', () => paintOrb());
  window.addEventListener('ayah:cuts', () => { if (!view.hidden) { ribbons(); tick(true); } });
  document.addEventListener('keydown', (e) => {
    if (view.hidden) return;
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    if (e.key === 'Escape') { if (M.inFocus() && $('pmPanel').hidden) { M.setFocus(false); return; } if (!$('pmPanel').hidden) { $('pmPanel').hidden = true; $('pmInfo').setAttribute('aria-expanded', 'false'); } else close(); }
    else if (e.key === 'PageDown') { e.preventDefault(); go(shown()[0] + step()); }
    else if (e.key === 'PageUp') { e.preventDefault(); go(shown()[0] - step()); }
  }, true);
  window.addEventListener('ayah:lang', () => { lastOrbState = ''; if (!view.hidden) { paintMode(); paintNote(); fillRepeat(); paintWhere(); paintOrb(); tone(); ribbons(); } });

  // a little later: timings in the background, so the first open is instant
  setTimeout(() => { if (tmState === 'none') loadTimings(); }, 1500);
})();
