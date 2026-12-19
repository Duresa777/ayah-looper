/*! Ayah Looper — © 2026 Duresa Haji. All rights reserved. https://ayahloop.com — see LICENSE */
/* =========================================================
   Ayah Looper — Saved surahs
   A shortlist of surahs kept in this browser (and synced to the
   cloud by app.js when signed in). Shared by every page:
     - AL_SAVED.list() / has(id) / toggle(item) / remove(id)
     - a slide-out "Saved" panel opened from the rail's #savedBtn
     - small toasts with Undo
   Needs i18n.js loaded first.
   ========================================================= */
(function () {
  const KEY = 'ayah_saved_v1';
  const t = (k, v) => window.AL_I18N.t(k, v);
  const STAR = '<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,3 63.6,17.1 83.2,16.8 82.9,36.4 97,50 82.9,63.6 83.2,83.2 63.6,82.9 50,97 36.4,82.9 16.8,83.2 17.1,63.6 3,50 17.1,36.4 16.8,16.8 36.4,17.1"/></svg>';

  // ---------- storage ----------
  function read() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && Array.isArray(d.items)) return clean(d); } catch (e) {}
    return { items: [], removed: {}, updatedAt: 0 };
  }
  // Saved lists can come back from the cloud, so keep only the expected fields, as plain short values
  const str = (v, n) => (typeof v === 'string' ? v : '').slice(0, n);
  function clean(d) {
    const items = (Array.isArray(d.items) ? d.items : []).slice(0, 300).map(i => (i && typeof i === 'object') ? {
      id: str(i.id, 120), audio: str(i.audio, 300), title: str(i.title, 60), reciter: str(i.reciter, 80), rk: str(i.rk, 20),
      ar: str(i.ar, 60), name: str(i.name, 80) || undefined,
      number: Number.isInteger(i.number) && i.number >= 1 && i.number <= 114 ? i.number : null,
      savedAt: Number(i.savedAt) || 0, lastOpened: Number(i.lastOpened) || undefined
    } : null).filter(i => i && i.id && i.title);
    const removed = {};
    if (d.removed && typeof d.removed === 'object') Object.keys(d.removed).slice(0, 500).forEach(k => { const t = Number(d.removed[k]); if (t) removed[str(k, 120)] = t; });
    return { items, removed, updatedAt: Number(d.updatedAt) || 0 };
  }
  function write(d, silent) {
    d.updatedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
    if (!silent) window.dispatchEvent(new CustomEvent('ayah:saved', { detail: d }));
  }
  // ---------- Reciters: the one list the whole site uses ----------
  // id: Quran.com reciter id (its ayah and word timings power "Split into Mushaf pages").
  // timed(n): the recording those timings belong to. plain(n): the library recording, when it is a
  // different file (only the first three reciters, whose older recordings people already cut).
  const QA = 'https://download.quranicaudio.com/';
  const p3 = (n) => String(n).padStart(3, '0');
  const RECITERS = [
    { rk: 'alafasy',    id: 7,   plain: n => `${QA}quran/mishaari_raashid_al_3afaasee/${p3(n)}.mp3`,   timed: n => `${QA}qdc/mishari_al_afasy/murattal/${n}.mp3` },
    { rk: 'minshawi',   id: 9,   plain: n => `${QA}quran/muhammad_siddeeq_al-minshaawee/${p3(n)}.mp3`, timed: n => `${QA}qdc/siddiq_minshawi/murattal/${n}.mp3` },
    { rk: 'husary',     id: 6,   plain: n => `${QA}quran/mahmood_khaleel_al-husaree/${p3(n)}.mp3`,     timed: n => `${QA}qdc/khalil_al_husary/murattal/${n}.mp3` },
    { rk: 'dosari',     id: 97,  timed: n => `${QA}quran/yasser_ad-dussary//${p3(n)}.mp3` },
    { rk: 'abdulbasit', id: 2,   timed: n => `${QA}qdc/abdul_baset/murattal/${n}.mp3` },
    { rk: 'abdulbasitm', id: 1,  timed: n => `${QA}qdc/abdul_baset/mujawwad/${n}.mp3` },
    { rk: 'sudais',     id: 3,   timed: n => `${QA}qdc/abdurrahmaan_as_sudais/murattal/${n}.mp3` },
    { rk: 'shuraim',    id: 10,  timed: n => `${QA}qdc/saud_ash-shuraym/murattal/${p3(n)}.mp3` },
    { rk: 'shatri',     id: 4,   timed: n => `${QA}qdc/abu_bakr_shatri/murattal/${n}.mp3` },
    { rk: 'rifai',      id: 5,   timed: n => `${QA}qdc/hani_ar_rifai/murattal/${n}.mp3` },
    { rk: 'tunaiji',    id: 161, timed: n => `${QA}qdc/khalifah_taniji/murattal/${n}.mp3` }
  ];
  const byRk = (rk) => RECITERS.find(x => x.rk === rk);
  const okN = (n) => Number.isInteger(+n) && +n >= 1 && +n <= 114;
  const audioFor = (rk, n) => { const r = byRk(rk); return r && okN(n) ? (r.plain || r.timed)(+n) : null; };
  const timedFor = (rk, n) => { const r = byRk(rk); return r && okN(n) ? r.timed(+n) : null; };
  // Which of our recordings is this address? Exact matches only — nothing else may be opened by a link.
  function findRecording(url) {
    const m = /\/0*(\d{1,3})\.mp3$/.exec(typeof url === 'string' ? url : '');
    if (!m || !okN(m[1])) return null;
    const n = +m[1];
    for (const r of RECITERS) {
      if (r.timed(n) === url) return { rk: r.rk, n, timed: true, separate: !!r.plain };
      if (r.plain && r.plain(n) === url) return { rk: r.rk, n, timed: false, separate: true };
    }
    return null;
  }
  // "Mushaf" copy: a timed recording kept apart from the library one (only for the first three reciters)
  const isMushaf = (item) => { const f = findRecording(item && item.audio); return !!(f && f.timed && f.separate); };
  const idFor = (item) => item.id || ((item.rk || 'file') + (isMushaf(item) ? '.mushaf' : '') + ':' + (item.number || item.title));

  const reciterName = (item) => (item.rk && t('rec_' + item.rk) !== 'rec_' + item.rk) ? t('rec_' + item.rk) : (item.reciter || '');
  // Cuts are stored per reciter ("ayahLooper_Al-Mulk__alafasy"); older cuts used the title alone
  const cutsKey = (item) => 'ayahLooper_' + String(item.title).replace(/\s+/g, '_') + (item.rk ? '__' + item.rk : '') + (isMushaf(item) ? '__qdc' : '');
  const defaultName = (item) => [item.title, reciterName(item), isMushaf(item) ? t('mushafTag') : null].filter(Boolean).join(' · ');

  const api = {
    list() { return read().items.slice().sort((a, b) => (b.lastOpened || b.savedAt) - (a.lastOpened || a.savedAt)); },
    raw: read,
    replace(d) { d = clean(d || {}); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} window.dispatchEvent(new CustomEvent('ayah:saved', { detail: d })); },
    idFor,
    has(id) { return read().items.some(i => i.id === id); },
    add(item) {
      const d = read(); item.id = idFor(item);
      if (!d.items.some(i => i.id === item.id)) d.items.push(Object.assign({}, item, { savedAt: Date.now() }));
      delete d.removed[item.id];
      write(d);
    },
    remove(id) { const d = read(); d.items = d.items.filter(i => i.id !== id); d.removed[id] = Date.now(); write(d); },
    // Combine this browser's list with the cloud copy: newest save or removal of each surah wins
    merge(a, b) {
      a = clean(a || {}); b = clean(b || {});
      const removed = Object.assign({}, a.removed || {});
      for (const k in (b.removed || {})) removed[k] = Math.max(removed[k] || 0, b.removed[k]);
      const byId = {};
      [...(a.items || []), ...(b.items || [])].forEach(it => {
        const cur = byId[it.id];
        if (!cur || (it.savedAt || 0) > (cur.savedAt || 0)) byId[it.id] = Object.assign({}, it, { lastOpened: Math.max(it.lastOpened || 0, cur ? cur.lastOpened || 0 : 0) || undefined });
      });
      const items = Object.values(byId).filter(it => !(removed[it.id] > (it.savedAt || 0)));
      // forget tombstones older than 90 days
      const cutoff = Date.now() - 90 * 864e5;
      for (const k in removed) if (removed[k] < cutoff) delete removed[k];
      return { items, removed, updatedAt: Date.now() };
    },
    toggle(item) {
      const id = idFor(item);
      if (api.has(id)) { const prev = read().items.find(i => i.id === id); api.remove(id); toast(t('removedToast'), () => api.add(prev)); return false; }
      api.add(item); toast(t('savedToast'), () => api.remove(id), true); return true;
    },
    touch(id) { const d = read(); const it = d.items.find(i => i.id === id); if (it) { it.lastOpened = Date.now(); write(d, true); } },
    cutsFor(item) {
      try {
        let raw = localStorage.getItem(cutsKey(item));
        const legacy = 'ayahLooper_' + String(item.title).replace(/\s+/g, '_');
        if (!raw && item.rk && !localStorage.getItem(legacy.replace('ayahLooper_', 'ayahLooper_migrated_'))) raw = localStorage.getItem(legacy);
        const s = JSON.parse(raw); return Array.isArray(s) ? s.length : 0;
      } catch (e) { return 0; }
    },
    RECITERS, audioFor, timedFor, findRecording, reciterName, cutsKey, defaultName,
    rename(id, name) {
      const d = read(); const it = d.items.find(i => i.id === id); if (!it) return;
      const clean = String(name || '').trim().slice(0, 80);
      if (!clean || clean === defaultName(it)) delete it.name; else it.name = clean;
      it.savedAt = Math.max(it.savedAt || 0, Date.now()); // newest edit wins when syncing
      write(d);
    },
    // Save with a name: opens the naming window, then saves (or renames if already saved)
    saveWithName(item, done) {
      item = Object.assign({}, item); item.id = idFor(item);
      const existing = read().items.find(i => i.id === item.id);
      askName(existing ? (existing.name || defaultName(existing)) : defaultName(item), !!existing, (name) => {
        if (existing) { api.rename(item.id, name); toast(t('renamedToast')); }
        else {
          const clean = String(name || '').trim();
          if (clean && clean !== defaultName(item)) item.name = clean.slice(0, 80);
          api.add(item); toast(t('savedToast'), () => api.remove(item.id), true);
        }
        if (done) done(true);
      });
    },
    hrefFor(item) {
      const q = new URLSearchParams({ audio: item.audio, title: item.title, reciter: item.reciter || '', rk: item.rk || '', ar: item.ar || '' });
      if (item.number) q.set('n', item.number);
      return 'index.html?' + q.toString();
    },
    card, open, close, toast
  };
  window.AL_SAVED = api;

  // ---------- one saved-surah card (used by the panel and the welcome shelf) ----------
  function card(item, opts = {}) {
    const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
    const wrap = el('div', 'saved-card' + (opts.compact ? ' compact' : ''));
    const a = el('a', 'saved-open'); a.href = api.hrefFor(item);
    a.addEventListener('click', () => api.touch(item.id));
    const med = el('span', 'medallion'); med.innerHTML = STAR; med.append(el('span', null, item.number || '•'));
    const names = el('span', 'saved-names');
    names.append(el('strong', null, item.name || item.title));
    const reciter = reciterName(item);
    const n = api.cutsFor(item);
    names.append(el('span', 'saved-meta', [item.name ? item.title : null, reciter, isMushaf(item) ? t('mushafTag') : null, n ? t('cutCount', { n }) : t('noCutsYet')].filter(Boolean).join(' · ')));
    a.append(med, names);
    if (item.ar) a.append(el('span', 'saved-ar arabic', item.ar));
    wrap.append(a);
    if (!opts.compact) {
      const ed = el('button', 'saved-remove saved-rename'); ed.type = 'button';
      ed.innerHTML = '<i class="ph ph-pencil-simple"></i>';
      ed.setAttribute('aria-label', t('renameItem', { title: item.name || item.title })); ed.title = ed.getAttribute('aria-label');
      ed.addEventListener('click', () => api.saveWithName(item));
      wrap.append(ed);
      const rm = el('button', 'saved-remove'); rm.type = 'button';
      rm.innerHTML = '<i class="ph ph-x"></i>';
      rm.setAttribute('aria-label', t('removeItem', { title: item.title })); rm.title = rm.getAttribute('aria-label');
      rm.addEventListener('click', () => api.toggle(item));
      wrap.append(rm);
    }
    return wrap;
  }

  // ---------- the slide-out panel ----------
  let panel, lastFocus;
  function build() {
    panel = document.createElement('div');
    panel.className = 'saved-overlay'; panel.id = 'savedPanel';
    panel.innerHTML = `
      <aside class="saved-panel" role="dialog" aria-modal="true" aria-labelledby="savedTitle">
        <header class="saved-head">
          <div>
            <h2 id="savedTitle" data-i18n="savedTitle"></h2>
            <p data-i18n="savedLede"></p>
          </div>
          <button class="close-modal" type="button" data-i18n-aria="close" aria-label="Close"><i class="ph ph-x"></i></button>
        </header>
        <div class="saved-list" id="savedList"></div>
      </aside>`;
    document.body.appendChild(panel);
    panel.addEventListener('click', (e) => { if (e.target === panel) close(); });
    panel.querySelector('.close-modal').addEventListener('click', close);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.classList.contains('show')) close(); });
    window.AL_I18N.apply();
  }
  function renderPanel() {
    if (!panel) return;
    const list = panel.querySelector('#savedList'); list.textContent = '';
    const items = api.list();
    if (!items.length) {
      list.innerHTML = `<div class="saved-empty">
          <span class="medallion big">${STAR}<span><i class="ph ph-bookmark-simple"></i></span></span>
          <h3></h3><p></p>
          <a href="library.html" class="action-btn primary"><i class="ph ph-books"></i> <span></span></a>
        </div>`;
      list.querySelector('h3').textContent = t('savedEmptyTitle');
      list.querySelector('p').textContent = t('savedEmptyText');
      list.querySelector('a span').textContent = t('browseLibrary');
      return;
    }
    items.forEach(it => list.append(card(it)));
  }
  function open() {
    if (!panel) build();
    renderPanel();
    lastFocus = document.activeElement;
    panel.classList.add('show');
    document.body.classList.add('panel-open');
    setTimeout(() => panel.querySelector('.close-modal').focus(), 50);
  }
  function close() {
    if (!panel) return;
    panel.classList.remove('show');
    document.body.classList.remove('panel-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  // ---------- naming window ----------
  let nameDlg, nameDone;
  function askName(value, isRename, done) {
    if (!nameDlg) {
      nameDlg = document.createElement('div');
      nameDlg.className = 'modal-overlay'; nameDlg.id = 'nameModal';
      nameDlg.setAttribute('role', 'dialog'); nameDlg.setAttribute('aria-modal', 'true'); nameDlg.setAttribute('aria-labelledby', 'nameTitle');
      nameDlg.innerHTML = `
        <form class="modal-content" novalidate>
          <button class="close-modal" type="button" aria-label="Close"><i class="ph ph-x"></i></button>
          <h3 id="nameTitle"></h3>
          <p class="modal-lede"></p>
          <label class="field-label" for="saveNameInput"></label>
          <input id="saveNameInput" class="text-input" type="text" maxlength="80" autocomplete="off">
          <div class="dialog-actions">
            <button type="button" class="action-btn" data-act="cancel"></button>
            <button type="submit" class="action-btn primary"><i class="ph-fill ph-bookmark-simple"></i> <span></span></button>
          </div>
        </form>`;
      document.body.appendChild(nameDlg);
      const closeIt = () => nameDlg.classList.remove('show');
      nameDlg.querySelector('.close-modal').addEventListener('click', closeIt);
      nameDlg.querySelector('[data-act="cancel"]').addEventListener('click', closeIt);
      nameDlg.addEventListener('click', (e) => { if (e.target === nameDlg) closeIt(); });
      nameDlg.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeIt(); } });
      nameDlg.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault(); const v = nameDlg.querySelector('input').value; closeIt(); if (nameDone) nameDone(v);
      });
    }
    nameDone = done;
    nameDlg.querySelector('h3').textContent = t(isRename ? 'nameEditTitle' : 'nameTitle');
    nameDlg.querySelector('.modal-lede').textContent = t('nameHint');
    nameDlg.querySelector('label').textContent = t('nameLabel');
    nameDlg.querySelector('[data-act="cancel"]').textContent = t('cancel');
    nameDlg.querySelector('button[type="submit"] span').textContent = t(isRename ? 'renameAction' : 'saveConfirm');
    nameDlg.querySelector('.close-modal').setAttribute('aria-label', t('close'));
    const input = nameDlg.querySelector('input'); input.value = value;
    nameDlg.classList.add('show');
    setTimeout(() => { input.focus(); input.select(); }, 60);
  }

  // ---------- toast with Undo ----------
  let toastEl, toastTimer;
  function toast(msg, undo, showOpen) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = '';
    const span = document.createElement('span'); span.textContent = msg; toastEl.append(span);
    if (showOpen) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = t('viewSaved');
      b.addEventListener('click', () => { toastEl.classList.remove('show'); open(); }); toastEl.append(b);
    }
    if (undo) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = t('undo');
      b.addEventListener('click', () => { undo(); toastEl.classList.remove('show'); }); toastEl.append(b);
    }
    toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 4200);
  }

  // ---------- rail button + count badge ----------
  function badge() {
    const n = read().items.length;
    document.querySelectorAll('[data-saved-count]').forEach(b => { b.textContent = n; b.hidden = !n; });
  }
  function init() {
    document.querySelectorAll('[data-open-saved]').forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); open(); }));
    badge();
    if (location.hash === '#saved') open();
  }
  window.addEventListener('ayah:saved', () => { badge(); renderPanel(); });
  window.addEventListener('ayah:lang', () => { if (panel && panel.classList.contains('show')) renderPanel(); });
  window.addEventListener('storage', (e) => { if (e.key === KEY) { badge(); renderPanel(); window.dispatchEvent(new CustomEvent('ayah:saved', { detail: read() })); } });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
