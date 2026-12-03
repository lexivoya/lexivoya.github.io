/* Lexivoya · Kurse: persönlicher Fortschritt je Kurs („3 von 8 Folgen geschafft“) und Stand je Folge.
   Die Weiter-Knöpfe je Kurs setzt lernstand.js (data-weiter-kurs), gleiche Logik wie „Weiterlernen“ im Menü.
   Folgen-Karten (Befund Andreas Reinert 2026-12-02): Stand je Karte neu / angefangen / ✓ geschafft; die Folge, zu der der
   Weiter-Knopf des Kurses führt (L.kursZiel), trägt „Loslegen“ bzw. „Weiter“ und ist hervorgehoben. */
(function () {
  'use strict';
  const L = window.Lernstand;
  function zeigen() {
    document.querySelectorAll('[data-fortschritt]').forEach(b => {
      const st = L.kursStand(b.dataset.fortschritt);
      b.querySelector('.fill').style.width = Math.min(100, 100 * st.geschafft / st.geplant) + '%';
      b.querySelector('label span:last-child').textContent = `${st.geschafft} von ${st.geplant} Folgen geschafft`;
    });
    document.querySelectorAll('.folge-status[data-folge]').forEach(s => {
      const f = L.folge(s.dataset.folge), q = Object.keys(f.quiz || {}).length;
      const stand = f.stempel ? 'fertig' : f.gesehen || q ? 'angefangen' : 'neu';
      s.textContent = { fertig: '✓ geschafft', angefangen: 'angefangen', neu: 'neu' }[stand];
      s.className = 'folge-status ' + stand;
    });
    document.querySelectorAll('ol[data-folgenliste]').forEach(ol => {
      const z = L.kursZiel(ol.dataset.folgenliste);
      ol.querySelectorAll('.folge-karte').forEach(li => {
        const ja = !!z.folge && li.dataset.folgeKarte === z.folge, b = li.querySelector('.fk-weiter');
        li.classList.toggle('ist-weiter', ja);
        if (b) { b.hidden = !ja; b.textContent = ja ? z.wort : ''; }
      });
    });
  }
  zeigen();
  document.addEventListener('lernstand', zeigen);
  document.addEventListener('folgen', zeigen);
})();
