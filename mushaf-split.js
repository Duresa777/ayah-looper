/*! Ayah Looper — © 2026 Duresa Haji. All rights reserved. https://ayahloop.com — see LICENSE */
/* =========================================================
   Ayah Looper — split a surah by the 15-line Mushaf
   Data: Quran.com public API (api.quran.com/api/v4)
     - chapter_recitations/{reciter}/{surah}?segments=true
         → the recording's address + every ayah's start/end, and every word's start/end
     - verses/by_chapter/{surah}?words=true&word_fields=line_number,v2_page&mushaf=1 (the 1421 print's lines and pages)
         → the page and line of every word in the standard 15-line Mushaf
   From those two, each page is cut into thirds (lines 1–5, 6–10, 11–15),
   or the surah is cut once per ayah. Times only fit Quran.com's own recording,
   so splitting also switches the player to that recording.
   ========================================================= */
(function () {
  const API = 'https://api.quran.com/api/v4';
  // Reciters (Quran.com ids and recordings) come from the shared list in saved.js
  const S = () => window.AL_SAVED;
  const recOf = (rk) => (S() && S().RECITERS.find(r => r.rk === rk)) || null;
  const THIRDS = [[1, 5], [6, 10], [11, 15]];

  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
  const int = (v) => (Number.isInteger(v) ? v : NaN);

  async function getJSON(url) {
    const res = await fetch(url, { credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  // ---------- timings for one recording ----------
  async function loadTimings(rk, surah) {
    const r = recOf(rk);
    if (!r) throw new Error('unknown reciter');
    const data = await getJSON(`${API}/chapter_recitations/${r.id}/${surah}?segments=true`);
    const f = data && data.audio_file;
    if (!f || typeof f.audio_url !== 'string') throw new Error('no audio');
    const verses = [];
    (f.timestamps || []).forEach(ts => {
      const m = /^(\d{1,3}):(\d{1,3})$/.exec(ts && ts.verse_key || '');
      const from = num(ts.timestamp_from), to = num(ts.timestamp_to);
      if (!m || +m[1] !== surah || !(to > from) || from < 0) return;
      const seg = {};
      (Array.isArray(ts.segments) ? ts.segments : []).forEach(s => {
        if (Array.isArray(s) && s.length >= 3 && Number.isInteger(s[0]) && num(s[1]) >= 0 && num(s[2]) >= num(s[1])) seg[s[0]] = [s[1], s[2]];
      });
      verses.push({ n: +m[2], from, to, seg });
    });
    verses.sort((a, b) => a.n - b.n);
    if (!verses.length) throw new Error('no timings');
    // the timings must belong to the recording we play, and to no other address
    if (f.audio_url !== r.timed(surah)) throw new Error('unknown recording');
    return { audioUrl: f.audio_url, verses };
  }

  // ---------- page & line of every word ----------
  async function loadWords(surah) {
    const words = [];
    for (let page = 1, guard = 0; page && guard < 20; guard++) {
      const data = await getJSON(`${API}/verses/by_chapter/${surah}?words=true&word_fields=line_number,v2_page&mushaf=1&per_page=50&page=${page}`);
      (data.verses || []).forEach(v => {
        const n = int(v.verse_number) || +(String(v.verse_key || '').split(':')[1]);
        (v.words || []).forEach(w => {
          if (w.char_type_name && w.char_type_name !== 'word') return; // skip the ayah-end marker
          const pos = int(w.position), pg = int(w.v2_page), line = int(w.line_number);
          if (n > 0 && pos > 0 && pg > 0 && line >= 1 && line <= 15) words.push({ v: n, pos, page: pg, line });
        });
      });
      const next = data.pagination && data.pagination.next_page;
      page = Number.isInteger(next) ? next : null;
    }
    if (!words.length) throw new Error('no words');
    return words;
  }

  // ---------- the cutting itself ----------
  function wordStart(verse, pos, wordCount) {
    if (verse.seg[pos]) return verse.seg[pos][0];
    return verse.from + (verse.to - verse.from) * (pos - 1) / Math.max(1, wordCount); // estimate if a word has no timing
  }

  function byAyah(t) {
    return t.verses.map(v => ({ start: v.from / 1000, end: v.to / 1000, a1: v.n, a2: v.n }));
  }

  function byPageThirds(t, words, keepWhole) {
    const vmap = {}; t.verses.forEach(v => { vmap[v.n] = v; });
    const count = {}; words.forEach(w => { count[w.v] = Math.max(count[w.v] || 0, w.pos); });
    const lastV = t.verses[t.verses.length - 1];

    // 1. group words into page thirds, in reading order
    const groups = [];
    words.forEach(w => {
      const third = THIRDS.findIndex(([a, b]) => w.line >= a && w.line <= b);
      const g = groups[groups.length - 1];
      if (g && g.page === w.page && g.third === third) g.words.push(w);
      else groups.push({ page: w.page, third, words: [w] });
    });

    // 2. where each group starts in the recording (optionally moved to the nearest ayah start)
    const starts = groups.map((g, i) => {
      if (i === 0) return t.verses[0].from;
      const w = g.words[0], v = vmap[w.v];
      if (!v) return NaN;
      if (!keepWhole || w.pos === 1) return w.pos === 1 ? v.from : wordStart(v, w.pos, count[w.v]);
      const before = w.pos - 1, after = count[w.v] - w.pos + 1;          // words to move back / forward
      if (before < after) return v.from;
      const next = vmap[w.v + 1];
      return next ? next.from : lastV.to;
    });

    // 3. turn starts into parts; drop parts that became empty after moving to whole ayahs
    const parts = [];
    groups.forEach((g, i) => {
      const start = starts[i], end = i + 1 < groups.length ? starts[i + 1] : lastV.to;
      if (!(end - start > 250)) return; // under a quarter second: merged into its neighbour
      const lines = g.words.map(w => w.line);
      // ayahs actually heard in this part
      const heard = t.verses.filter(v => v.to > start + 1 && v.from < end - 1).map(v => v.n);
      parts.push({ start: start / 1000, end: end / 1000, page: g.page, l1: Math.min(...lines), l2: Math.max(...lines),
                   a1: heard.length ? heard[0] : g.words[0].v, a2: heard.length ? heard[heard.length - 1] : g.words[g.words.length - 1].v });
    });
    // keep parts contiguous after any drop, and number them within each page
    for (let i = 1; i < parts.length; i++) parts[i].start = parts[i - 1].end;
    const perPage = {};
    parts.forEach(p => { perPage[p.page] = (perPage[p.page] || 0) + 1; p.part = perPage[p.page]; });
    return parts;
  }

  // Public: fetch everything and split. mode: 'pages' | 'ayahs'
  // The recording's real length must match the timings, or every cut would land in the wrong place.
  // (Quran.com's Abdul Basit Murattal Al-Baqara, for one, runs 17 minutes past its timings.)
  function lengthOf(url) {
    return new Promise((resolve) => {
      const a = new Audio(); a.preload = 'metadata';
      const done = (v) => { clearTimeout(timer); a.removeAttribute('src'); try { a.load(); } catch (e) {} resolve(v); };
      const timer = setTimeout(() => done(NaN), 20000);
      a.onloadedmetadata = () => done(a.duration);
      a.onerror = () => done(NaN);
      a.src = url;
    });
  }
  async function checkLength(timings) {
    const last = timings.verses[timings.verses.length - 1].to / 1000;
    const len = await lengthOf(timings.audioUrl);
    if (!Number.isFinite(len)) return;                     // can't tell (offline, slow): the timings still match by address
    if (Math.abs(len - last) > Math.max(5, last * 0.02)) throw new Error('mismatch');
  }

  async function split(rk, surah, mode, keepWhole) {
    const timings = await loadTimings(rk, surah);
    await checkLength(timings);
    let parts;
    if (mode === 'ayahs') parts = byAyah(timings);
    else parts = byPageThirds(timings, await loadWords(surah), keepWhole !== false);
    if (!parts.length) throw new Error('nothing to split');
    return { audioUrl: timings.audioUrl, parts };
  }

  // Is this one of our timed recordings? isQdc: a timed copy kept apart from the library recording
  // (cuts on it are stored separately). isTimed: any recording the timings belong to.
  const found = (url) => S() ? S().findRecording(url) : null;
  function isQdc(url) { const f = found(url); return !!(f && f.timed && f.separate); }
  function isTimed(url) { const f = found(url); return !!(f && f.timed); }
  function qdcUrl(rk, surah) { return S() ? S().timedFor(rk, surah) : null; }
  const canSplit = (rk) => !!recOf(rk);

  // For the Mushaf page: checked timings of one recording (cached), and its page-third parts
  const tCache = new Map();
  function timings(rk, surah) {
    const k = rk + ':' + surah;
    if (!tCache.has(k)) tCache.set(k, loadTimings(rk, surah).then(async t => { await checkLength(t); return t; }).catch(e => { tCache.delete(k); throw e; }));
    return tCache.get(k);
  }
  const pCache = new Map();
  function pageParts(rk, surah) {
    const k = rk + ':' + surah;
    if (!pCache.has(k)) pCache.set(k, Promise.all([timings(rk, surah), loadWords(surah)]).then(([t, w]) => byPageThirds(t, w, true)).catch(e => { pCache.delete(k); throw e; }));
    return pCache.get(k);
  }

  window.AL_SPLIT = { split, isQdc, isTimed, qdcUrl, canSplit, timings, pageParts, _byPageThirds: byPageThirds, _byAyah: byAyah };
})();
