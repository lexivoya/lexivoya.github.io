/* Lexivoya · Kurse (beide Welten, seit 2026-12-18-04 auch /en/schnack/): persönlicher Fortschritt je Kurs („3 von 8 Folgen geschafft“) und Stand je Folge.
   Die Weiter-Knöpfe je Kurs setzt lernstand.js (data-weiter-kurs), gleiche Logik wie „Weiterlernen“ im Menü.
   Folgen-Karten (Befund Andreas Reinert 2026-12-02): Stand je Karte neu / angefangen / ✓ geschafft; die Folge, zu der der
   Weiter-Knopf des Kurses führt (L.kursZiel), trägt „Loslegen“ bzw. „Weiter“ und ist hervorgehoben. */
(function () {
  'use strict';
  const L = window.Lernstand, EN = L.welt === 'en';
  const T = EN ? { geschafft: (a, b) => `${a} of ${b} episodes completed`, fertig: '✓ completed', angefangen: 'started', neu: 'new', folgen: (a, b) => `${a} of ${b} episodes`, vorb: 'in preparation', kap: 'Chapter', von: 'of' }
    : { geschafft: (a, b) => `${a} von ${b} Folgen geschafft`, fertig: '✓ geschafft', angefangen: 'angefangen', neu: 'neu', folgen: (a, b) => `${a} von ${b} Folgen`, vorb: 'in Vorbereitung', kap: 'Kapitel', von: 'von' };
  function zeigen() {
    document.querySelectorAll('[data-fortschritt]').forEach(b => {
      const st = L.kursStand(b.dataset.fortschritt);
      b.querySelector('.fill').style.width = Math.min(100, 100 * st.geschafft / st.geplant) + '%';
      b.querySelector('label span:last-child').textContent = T.geschafft(st.geschafft, st.geplant);
    });
    document.querySelectorAll('.folge-status[data-folge]').forEach(s => {
      const f = L.folge(s.dataset.folge), q = Object.keys(f.quiz || {}).length;
      const stand = f.stempel ? 'fertig' : f.gesehen || q ? 'angefangen' : 'neu';
      s.textContent = T[stand];
      s.className = 'folge-status ' + stand;
    });
    document.querySelectorAll('ol[data-folgenliste]').forEach(ol => {
      const z = L.kursZiel(ol.dataset.folgenliste);
      ol.querySelectorAll('.folge-karte[data-folge-karte]').forEach(li => {
        const ja = !!z.folge && li.dataset.folgeKarte === z.folge, b = li.querySelector('.fk-weiter');
        li.classList.toggle('ist-weiter', ja);
        if (b) { b.hidden = !ja; b.textContent = ja ? z.wort : ''; }
      });
    });
  }
  // ---------------------------------------------------------------- Stufe → Kapitel → Folge (Auftrag 2026-12-15-09)
  // Ohne JavaScript: <details>/<summary>, offen ist das Kapitel der ersten erschienenen Folge (bauen.py). Hier nur Komfort:
  // Zähler je Kapitel/Stufe aus dem Lernstand, sichtbare Kapitel nach dem Folgen-Fenster, aktuelles Kapitel offen, fertige zu;
  // eine eigene Wahl (auf/zu) merkt sich der Browser (localStorage, mit try/catch). aria-expanded folgt dem Zustand.
  const AUF = 'lexivoya.kapitel-auf';
  let gemerkt = {};
  try { gemerkt = JSON.parse(localStorage.getItem(AUF) || '{}') || {}; } catch (e) { gemerkt = {}; }
  const auto = new WeakMap();                            // eigene Änderungen an open (toggle kommt später, asynchron) nicht merken
  const ids = el => (el.dataset.folgen || '').split(' ').filter(Boolean);
  const geschafft = list => list.filter(id => L.folge(id).stempel).length;
  function stufenZeigen() {
    document.querySelectorAll('[data-stufen]').forEach(box => {
      const serie = box.dataset.stufen, z = L.kursZiel(serie);
      let wo = null;
      box.querySelectorAll('section.stufe').forEach(sec => {
        let sichtbar = false, erschienen = false;
        sec.querySelectorAll('.kapitel').forEach(kap => {
          const f = ids(kap), g = +kap.dataset.geplant || 8, x = geschafft(f), det = kap.querySelector('details'), leer = kap.querySelector('.kap-leer');
          const ol = kap.querySelector('ol'), da = !!(ol && ol.children.length);
          if (det) det.hidden = !da;
          if (leer) leer.hidden = da;
          sichtbar = sichtbar || da; erschienen = erschienen || !!(ol && ol.querySelector('.folge-karte'));
          const st = kap.querySelector('[data-kapitel-stand]');
          if (st) st.textContent = T.folgen(x, g);
          kap.classList.toggle('fertig', x >= g);
          const hier = !!z.folge && f.includes(z.folge);
          if (hier && da) wo = { stufe: sec.dataset.stufe, kap };
          if (!det) return;
          // eigene Wahl > aktuelles Kapitel (Ziel von «Weiter») offen > fertige zu; ohne Ziel das Start-Kapitel des Baus
          const id = kap.dataset.kapitel, eigen = Object.prototype.hasOwnProperty.call(gemerkt, id);
          const soll = eigen ? !!gemerkt[id] : x >= g ? false : z.folge ? hier : kap.dataset.start === '1';
          if (det.open !== soll) { auto.set(det, soll); det.open = soll; }
          det.querySelector('summary').setAttribute('aria-expanded', det.open ? 'true' : 'false');
        });
        const leer = sec.querySelector('.stufe-leer'); if (leer) leer.hidden = sichtbar;
        const s = sec.querySelector('[data-stufe-stand]');
        if (s) s.textContent = T.geschafft(geschafft(ids(s)), +sec.dataset.geplant || 0);
        // Reiter: Link nur, wenn die Stufe eine erschienene Folge hat (sonst «in Vorbereitung» ohne Link)
        const r = document.querySelector(`[data-stufe-reiter="${sec.id}"]`);
        if (r && (r.tagName === 'A') !== erschienen) {
          const n = document.createElement(erschienen ? 'a' : 'span');
          n.dataset.stufeReiter = sec.id;
          if (erschienen) { n.href = '#' + sec.id; n.textContent = sec.dataset.stufe; }
          else { n.className = 'reiter-leer'; n.innerHTML = `${sec.dataset.stufe} <small>${T.vorb}</small>`; }
          r.replaceWith(n);
        }
      });
      const zeile = document.querySelector(`[data-kurs-wo="${serie}"]`);
      if (zeile && wo) {
        const c = L.kapitelVon(z.folge);
        if (c) zeile.textContent = `${c.stufe} · ${T.kap} ${c.nr}${c.von ? ` ${T.von} ${c.von}` : ''} · ${c.titel}`;
      }
    });
  }
  document.addEventListener('toggle', ev => {             // toggle bubbelt nicht: Abfangen in der Capture-Phase
    const det = ev.target;
    if (!(det instanceof HTMLElement) || !det.matches('.kapitel > details')) return;
    det.querySelector('summary').setAttribute('aria-expanded', det.open ? 'true' : 'false');
    if (auto.has(det)) { const w = auto.get(det); auto.delete(det); if (w === det.open) return; }
    gemerkt[det.parentElement.dataset.kapitel] = det.open;
    try { localStorage.setItem(AUF, JSON.stringify(gemerkt)); } catch (e) {}
  }, true);
  function alles() { zeigen(); stufenZeigen(); }
  alles();
  document.addEventListener('lernstand', alles);
  document.addEventListener('folgen', alles);
})();
