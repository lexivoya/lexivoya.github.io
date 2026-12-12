/* Lexivoya · Kontakt-Seite: Adresse kopieren (Zwischenablage, sonst markieren).
   Beschriftungen aus data-text* des Knopfs (deutsche und englische Welt, W1 2026-12-06). */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), k = $('#mail-kopieren');
  if (!k) return;
  const text = (n, s) => k.dataset[n] || s;
  k.addEventListener('click', () => {
    const m = $('#mail').textContent.trim();
    (navigator.clipboard ? navigator.clipboard.writeText(m) : Promise.reject()).then(() => { k.textContent = text('textKopiert', 'Kopiert ✓'); },
      () => { const r = document.createRange(); r.selectNodeContents($('#mail')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); k.textContent = text('textMarkiert', 'Markiert — jetzt kopieren'); });
    setTimeout(() => { k.textContent = text('text', 'Adresse kopieren'); }, 2500);
  });
})();
