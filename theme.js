/*! Ayah Looper — © 2026 Duresa Haji. All rights reserved. https://ayahloop.com — see LICENSE */
// Runs first on every page: apply the saved theme before anything draws, and refuse to be
// shown inside another website's frame (stops "clickjacking" tricks).
(function () {
  try { document.documentElement.setAttribute('data-theme', localStorage.getItem('ayah_theme') || 'coffee'); } catch (e) {}
  if (window.top !== window.self) {
    document.documentElement.style.display = 'none';
    try { window.top.location.replace(window.self.location.href); } catch (e) {}
  }
})();
