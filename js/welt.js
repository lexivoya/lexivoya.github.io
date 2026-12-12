/* Lexivoya · Deutsche und englische Welt (Website-Auftrag W1, Andreas Reinert 2026-12-06; Hinweis freigegeben 03.12.2026).
   - Standard ist Deutsch (/), Englisch liegt unter /en/. Der Umschalter DE/EN (Kopfzeile, auch in der App) merkt die Wahl
     im Browser (localStorage, nur dieses Gerät, keine Cookies).
   - Gemerkte Wahl: Wer ausdrücklich „EN“ gewählt hat, landet beim nächsten Aufruf der deutschen Startseite (/) auf /en/
     (nur die Startseite, nur nach eigener Wahl; ohne Wahl nie eine Umleitung). „DE“ wählen hebt das wieder auf.
   - Englische Browsersprache ohne eigene Wahl: auf deutschen Seiten EINMAL der dezente, schliessbare Hinweis „This site is
     also available in English“. Keine Umleitung, kein Ton, nichts wird übertragen. */
(function () {
  'use strict';
  const WAHL = 'lexivoya.sprache', HINWEIS = 'lexivoya.sprachhinweis';
  const welt = document.documentElement.lang === 'en' ? 'en' : 'de';
  const lies = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const schreib = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  if (welt === 'de' && location.pathname === '/' && lies(WAHL) === 'en') { location.replace('/en/'); return; }
  document.addEventListener('click', e => {
    const a = e.target && e.target.closest && e.target.closest('a[data-sprache]');
    if (a && e.isTrusted) { schreib(WAHL, a.dataset.sprache); schreib(HINWEIS, '1'); }
  }, true);
  function englisch() {
    const l = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    return /^en\b/i.test(l);
  }
  function hinweis() {
    if (welt !== 'de' || lies(WAHL) || lies(HINWEIS) || !englisch() || document.getElementById('sprachhinweis')) return;
    const ziel = document.querySelector('.sprachwahl a[data-sprache="en"]');
    const kopf = document.querySelector('header');
    if (!ziel || !kopf) return;
    const box = document.createElement('aside');
    box.id = 'sprachhinweis'; box.className = 'sprachhinweis'; box.lang = 'en'; box.setAttribute('role', 'note');
    box.innerHTML = '<div class="wrap sh-zeile"><p>This site is also available in English. ' +
      '<a href="' + ziel.getAttribute('href') + '" hreflang="en" data-sprache="en">Switch to English</a></p>' +
      '<button type="button" class="sh-zu" aria-label="Close this note">×</button></div>';
    box.querySelector('button').addEventListener('click', () => box.remove());
    kopf.after(box);
    schreib(HINWEIS, '1');                               // einmalig: erscheint auf keiner weiteren Seite mehr
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hinweis); else hinweis();
})();
