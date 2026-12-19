/* Lexivoya · Startseite: Fortschritt aus dem Lernstand dieses Browsers.
   Beide Welten (seit 2026-12-18-04): DE CHINWAG, EN SCHNACK. Der Abschnitt „Dein Fortschritt“ gehört zur aktuellen Serie der Startseite (CHINWAG); alle Kurse zeigt /kurse/. */
(function () {
  'use strict';
  const L = window.Lernstand, D = L.daten, $ = s => document.querySelector(s);
  const K = L.kurs('chinwag') || D.kurse[0], EN = L.welt === 'en';
  if (!K || !$('#b-folgen')) return;                     // englische Welt ohne Lernkurs: kein Fortschritt
  const alle = L.kursWoerter(K.serie);
  const T = EN ? { folgen: 'episodes', aktiv: (a, b) => `${a} of ${b} active`, wort: n => (n === 1 ? '1 word' : `${n} words`), stand: 'Your progress, stored only in this browser.', leer: x => `Still empty: start with ${x}.`, folge: 'Episode' }
    : { folgen: 'Folgen', aktiv: (a, b) => `${a} von ${b} aktiv`, wort: n => (n === 1 ? '1 Wort' : `${n} Wörter`), stand: 'Dein Stand — nur in diesem Browser gespeichert.', leer: x => `Noch leer: Starte mit ${x}.`, folge: 'Folge' };
  function balken(sel, wert, max, text) {
    const b = $(sel); b.querySelector('.fill').style.width = (max ? Math.min(100, 100 * wert / max) : 0) + '%';
    b.querySelector('label span:last-child').textContent = text;
  }
  function zeigen() {
    const st = L.kursStand(K.serie);
    const imHeft = alle.filter(id => L.tinte(id) !== 'neu').length, faellig = L.faellige(alle).length;
    balken('#b-folgen', st.geschafft, st.geplant, `${st.geschafft} / ${st.geplant} ${T.folgen}`);
    balken('#b-heft', imHeft, alle.length, T.aktiv(imHeft, alle.length));
    balken('#b-heute', faellig, Math.max(faellig, 1), T.wort(faellig));
    $('#dash-note').textContent = L.hatDaten() ? T.stand : T.leer(K.folgen[0] ? L.folgeKontext(K.folgen[0]) : `${K.sprache} · ${K.niveau} · ${T.folge} 1`);
  }
  zeigen();
  document.addEventListener('folgen', zeigen);           // Sendetermin erreicht: Fortschritt neu
})();
