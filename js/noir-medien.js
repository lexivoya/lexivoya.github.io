/* Lexivoya · NOIR-Medien (Auftrag Andreas Reinert 2026-12-03): Hörbuchfassung (Folgenseite) und Trailer (/noir/).
   Wie das Anleitungsvideo (hilfe.js): <audio>/<video> liegen in einem <template> (vor dem Klick kein Abruf). Erst ein echter
   Klick setzt sie ein und startet sie. Jede Quelle ist angemeldet (Eine-Tonquelle-Regel: startet sie, verstummen Video und andere
   Quellen; startet eine andere, pausiert sie), spielt nur direkt nach einer Nutzer-Aktion (L.tonErlaubt), verstummt, wenn der Tab
   in den Hintergrund geht (L.beiStille), und setzt sich nie von selbst fort. Wachen: ton_wache, EINE_TONQUELLE (bauen.py). */
(function () {
  'use strict';
  const L = window.Lernstand;

  // ---------------------------------------------------------------- Hörbuchfassung (Folgenseite)
  const hbKnopf = document.querySelector('.hb-start'), hbVorlage = document.getElementById('hoerbuch-vorlage');
  if (hbKnopf && hbVorlage) {
    let a = null;
    const hbStopp = () => { if (a && !a.paused) a.pause(); };
    L.tonquelle('hoerbuch', hbStopp); L.beiStille(hbStopp);
    hbKnopf.addEventListener('click', () => {
      if (!L.tonErlaubt()) return;                      // nur nach echtem Klick/Tipp
      a = hbVorlage.content.firstElementChild.cloneNode(true);
      a.addEventListener('play', () => {
        if (!L.tonErlaubt()) { a.pause(); return; }      // ohne Klick direkt davor: nicht abspielen
        L.exklusiv('hoerbuch');
      });
      hbKnopf.replaceWith(a);
      L.exklusiv('hoerbuch');
      a.play().catch(() => {});                         // im Klick: iOS erlaubt den Start nur direkt aus der Nutzer-Aktion
    });
  }

  // ---------------------------------------------------------------- Trailer (/noir/)
  const trKnopf = document.querySelector('.tr-start'), trVorlage = document.getElementById('trailer-vorlage');
  if (trKnopf && trVorlage) {
    let v = null;
    const trStopp = () => { if (v && !v.paused) v.pause(); };
    L.tonquelle('trailer', trStopp); L.beiStille(trStopp);
    trKnopf.addEventListener('click', () => {
      if (!L.tonErlaubt()) return;                      // nur nach echtem Klick/Tipp
      v = trVorlage.content.firstElementChild.cloneNode(true);
      v.addEventListener('play', () => {
        if (!L.tonErlaubt()) { v.pause(); return; }      // ohne Klick direkt davor: nicht abspielen
        L.exklusiv('trailer');
      });
      trKnopf.replaceWith(v);
      L.exklusiv('trailer');
      v.play().catch(() => {});
    });
  }

  // ---------------------------------------------------------------- Film (Folgenseite, W3 Teil 2)
  // Eigener Player: <video> mit Handy-Fassung und Untertiteln EN/DE als <track> (von R2). Start über «Film abspielen» oder ein
  // Kapitel (springt an die Zeit). Gestartet wird nur aus diesen zwei Klick-Handlern (Ton-Wache in bauen.py).
  const fiKnopf = document.querySelector('.film-start'), fiVorlage = document.getElementById('film-vorlage');
  if (fiKnopf && fiVorlage) {
    let fv = null;
    const fiStopp = () => { if (fv && !fv.paused) fv.pause(); };
    L.tonquelle('film', fiStopp); L.beiStille(fiStopp);
    const fiStart = (t) => {
      if (!fv) {
        fv = fiVorlage.content.firstElementChild.cloneNode(true);
        fv.addEventListener('play', () => {
          if (!L.tonErlaubt()) { fv.pause(); return; }   // ohne Klick direkt davor: nicht abspielen
          L.exklusiv('film');
        });
        fiKnopf.replaceWith(fv);
      }
      if (t != null && isFinite(t)) { try { fv.currentTime = t; } catch (e) { /* vor den Metadaten: Startposition */ } }
      L.exklusiv('film');
      fv.play().catch(() => {});                        // im Klick: iOS erlaubt den Start nur direkt aus der Nutzer-Aktion
    };
    fiKnopf.addEventListener('click', () => {
      if (!L.tonErlaubt()) return;                      // nur nach echtem Klick/Tipp
      fiStart(null);
    });
    document.querySelectorAll('.film-kapitel').forEach(b => b.addEventListener('click', () => {
      if (!L.tonErlaubt()) return;
      fiStart(Number(b.dataset.t));
    }));
  }
})();
