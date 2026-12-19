/*! Ayah Looper — © 2026 Duresa Haji. All rights reserved. https://ayahloop.com — see LICENSE */
/* =========================================================
   "How to use Ayah Looper": an animated walkthrough (Settings › More),
   plus the Performance choice in Settings (automatic / all effects / light).
   ========================================================= */
(() => {
  const $ = (id) => document.getElementById(id);
  const t = (k, v) => (window.AL_I18N ? window.AL_I18N.t(k, v) : k);
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const STAR = '<svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,3 63.6,17.1 83.2,16.8 82.9,36.4 97,50 82.9,63.6 83.2,83.2 63.6,82.9 50,97 36.4,82.9 16.8,83.2 17.1,63.6 3,50 17.1,36.4 16.8,16.8 36.4,17.1"/></svg>';

  // ---------------------------------------------------------------- Performance setting
  function perfUI() {
    const seg = $('perfSeg'); if (!seg) return;
    const pref = store.get('ayah_perf') || 'auto';
    seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.perf === pref)));
    const P = window.AL_PERF || {};
    $('perfHint').textContent = pref === 'auto' ? t(P.slow ? 'perfAutoLite' : 'perfAutoFull') : t(pref === 'lite' ? 'perfLiteHint' : 'perfFullHint');
  }
  function setPerf(pref) {
    store.set('ayah_perf', pref);
    const P = window.AL_PERF || {};
    const lite = pref === 'lite' || (pref === 'auto' && P.slow);
    document.documentElement.classList.toggle('lite', lite);
    if (window.AL_PERF) { window.AL_PERF.lite = lite; window.AL_PERF.pref = pref; }
    perfUI();
  }
  const seg = $('perfSeg');
  if (seg) {
    seg.addEventListener('click', (e) => { const b = e.target.closest('button[data-perf]'); if (b) setPerf(b.dataset.perf); });
    window.addEventListener('ayah:lang', perfUI);
    perfUI();
  }

  // ---------------------------------------------------------------- the walkthrough
  const lines = (n, cls = '') => Array.from({ length: n }, (_, i) => `<i class="gd-ln ${cls}" style="--i:${i}"></i>`).join('');
  const part = (n, extra = '') => `<div class="gd-part ${extra}" style="--i:${n}"><span class="gd-medal">${STAR}<b>${n}</b></span><span class="gd-pl"><i></i><i></i></span></div>`;
  const SCENES = [
    // 1. pick a surah
    `<div class="gd-scene" data-s="1">
       <div class="gd-top"><span class="gd-dot"></span><span class="gd-bar w40"></span></div>
       <div class="gd-chip">${STAR}<span class="gd-bar w60"></span></div>
       <div class="gd-cards">
         <div class="gd-card"><b class="ar">الفاتحة</b><span class="gd-bar w50"></span></div>
         <div class="gd-card pick"><b class="ar">الملك</b><span class="gd-bar w50"></span></div>
         <div class="gd-card"><b class="ar">يس</b><span class="gd-bar w50"></span></div>
         <div class="gd-card"><b class="ar">الرحمن</b><span class="gd-bar w50"></span></div>
         <div class="gd-card"><b class="ar">الكهف</b><span class="gd-bar w50"></span></div>
         <div class="gd-card"><b class="ar">الواقعة</b><span class="gd-bar w50"></span></div>
       </div>
       <span class="gd-tap" style="--x:72%;--y:58%;--d:1.6s"></span>
     </div>`,
    // 2. split
    `<div class="gd-scene" data-s="2">
       <div class="gd-hero"><b class="ar">الملك</b><span class="gd-bar w50"></span></div>
       <div class="gd-btn split"><i class="ph ph-rows"></i><span class="gd-bar w60"></span></div>
       <div class="gd-list"><div class="gd-head"><span class="gd-bar w30"></span></div>${part(1)}${part(2)}${part(3)}</div>
       <span class="gd-tap" style="--x:50%;--y:39%;--d:1s"></span>
     </div>`,
    // 3. loop a part, repeat, then next
    `<div class="gd-scene" data-s="3">
       <div class="gd-time"><i></i></div>
       <div class="gd-badge"><span class="gd-rep">1</span> / 3</div>
       <div class="gd-list static"><div class="gd-head"><span class="gd-bar w30"></span></div>${part(1)}${part(2, 'loop')}${part(3, 'after')}</div>
       <span class="gd-tap" style="--x:50%;--y:63%;--d:.7s"></span>
     </div>`,
    // 4. read along in the Mushaf
    `<div class="gd-scene" data-s="4">
       <div class="gd-btn mushaf"><i class="ph-fill ph-book-open-text"></i><span class="gd-bar w40"></span></div>
       <span class="gd-tap" style="--x:50%;--y:20%;--d:.5s"></span>
       <div class="gd-page">
         <div class="gd-band"><span class="ar">سورة الملك</span></div>
         <div class="gd-lines">${lines(5)}${lines(5, 'wash')}${lines(4)}</div>
         <i class="gd-glow"></i>
         <div class="gd-ribs"><i></i><i class="on"></i><i></i></div>
       </div>
     </div>`,
    // 5. the star medallion
    `<div class="gd-scene" data-s="5">
       <div class="gd-page still">
         <div class="gd-lines">${lines(5)}${lines(5, 'wash')}${lines(5)}</div>
         <div class="gd-ribs"><i></i><i class="on a"></i><i class="b"></i></div>
       </div>
       <div class="gd-orb"><span class="gd-orb-star"><svg viewBox="0 0 40 40"><circle class="trk" cx="20" cy="20" r="17"/><circle class="prg" cx="20" cy="20" r="17" pathLength="100"/></svg><span class="s">${STAR}</span></span><span class="gd-orb-txt"><span class="gd-bar w70"></span><span class="gd-bar w40 dim"></span></span></div>
       <span class="gd-tap drag" style="--x:50%;--y:90%;--d:1.2s"></span>
     </div>`
  ];
  const N = SCENES.length, SCENE_MS = 6200;
  let modal = null, idx = 0, timer = 0, repTimers = [];
  const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function build() {
    modal = document.createElement('div');
    modal.className = 'modal-overlay gd-overlay';
    modal.id = 'guideModal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'gdTitle');
    modal.innerHTML = `
      <div class="modal-content gd-modal">
        <button class="close-modal" id="gdClose"><i class="ph ph-x"></i></button>
        <h3 id="gdTitle"></h3>
        <div class="gd-wrap">
          <div class="gd-phone" dir="ltr" aria-hidden="true"><div class="gd-screen">${SCENES.join('')}</div></div>
          <div class="gd-copy" aria-live="polite">
            <p class="gd-step" id="gdStep"></p>
            <h4 id="gdHead"></h4>
            <p id="gdText"></p>
            <div class="gd-dots" id="gdDots">${Array.from({ length: N }, (_, i) => `<button type="button" data-i="${i}"></button>`).join('')}</div>
            <div class="gd-nav">
              <button type="button" class="action-btn" id="gdBack"></button>
              <button type="button" class="action-btn primary" id="gdNext"></button>
            </div>
          </div>
        </div>
      </div>`;
    document.body.append(modal);
    $('gdClose').addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    modal.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') show(document.documentElement.dir === 'rtl' ? idx - 1 : idx + 1);
      if (e.key === 'ArrowLeft') show(document.documentElement.dir === 'rtl' ? idx + 1 : idx - 1);
    });
    $('gdBack').addEventListener('click', () => show(idx - 1));
    $('gdNext').addEventListener('click', () => (idx === N - 1 ? close() : show(idx + 1)));
    $('gdDots').addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (b) show(+b.dataset.i); });
    window.addEventListener('ayah:lang', () => { if (modal.classList.contains('show')) words(); });
  }
  function words() {
    $('gdTitle').textContent = t('gdTitle');
    $('gdClose').setAttribute('aria-label', t('close'));
    $('gdStep').textContent = t('gdStep', { n: idx + 1, m: N });
    $('gdHead').textContent = t('gd' + (idx + 1) + 't');
    $('gdText').textContent = t('gd' + (idx + 1));
    $('gdBack').textContent = t('gdBack');
    $('gdBack').disabled = idx === 0;
    $('gdNext').textContent = idx === N - 1 ? t('gdDone') : t('gdNext');
    $('gdDots').querySelectorAll('button').forEach((b, i) => { b.setAttribute('aria-label', t('gdStep', { n: i + 1, m: N })); b.setAttribute('aria-current', String(i === idx)); });
  }
  function show(i) {
    idx = Math.max(0, Math.min(N - 1, i));
    clearTimeout(timer); repTimers.forEach(clearTimeout); repTimers = [];
    modal.querySelectorAll('.gd-scene').forEach((s, k) => {
      s.classList.remove('on');
      if (k === idx) { void s.offsetWidth; s.classList.add('on'); }   // restart its animations
    });
    words();
    if (idx === 2) {                                              // the repeat counter ticks 1 → 2 → 3, then part 3 takes over
      const rep = modal.querySelector('.gd-scene[data-s="3"] .gd-rep');
      rep.textContent = '1';
      [[2600, '2'], [3800, '3'], [5000, '1']].forEach(([ms, v]) => repTimers.push(setTimeout(() => { rep.textContent = v; }, reduce() ? 0 : ms)));
    }
    if (!reduce()) timer = setTimeout(() => { if (modal.classList.contains('show')) show((idx + 1) % N); }, SCENE_MS);
  }
  function open() {
    if (!modal) build();
    const sm = $('settingsModal'); if (sm) sm.classList.remove('show');
    modal.classList.add('show');
    show(0);
    setTimeout(() => $('gdNext').focus({ preventScroll: true }), 60);
  }
  function close() {
    if (!modal) return;
    modal.classList.remove('show');
    clearTimeout(timer); repTimers.forEach(clearTimeout);
    const b = $('guideBtn'); if (b) b.focus({ preventScroll: true });
  }
  const btn = $('guideBtn');
  if (btn) btn.addEventListener('click', open);
  window.AL_GUIDE = { open };
})();
