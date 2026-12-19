/*! Ayah Looper — © 2026 Duresa Haji. All rights reserved. https://ayahloop.com — see LICENSE */
// Light mode: on slower phones (little memory, few cores) or with data saver on, the site drops
// blur and continuous motion and fetches less ahead. Every feature stays. The choice can be set in
// Settings: auto (default), full, or lite.
(() => {
  let pref = 'auto';
  try { pref = localStorage.getItem('ayah_perf') || 'auto'; } catch (e) {}
  const c = navigator.connection || {};
  const mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  const saveData = !!c.saveData || /(^|-)2g$/.test(c.effectiveType || '');
  const slow = saveData || mem <= 2 || (mem <= 4 && cores <= 4);
  const lite = pref === 'lite' || (pref === 'auto' && slow);
  document.documentElement.classList.toggle('lite', lite);
  window.AL_PERF = { lite, saveData, pref, slow };
})();
