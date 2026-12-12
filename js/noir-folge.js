/* Lexivoya · NOIR-Folgenseite (Auftrag Andreas Reinert 2026-12-02): Video (erst nach Klick, youtube-nocookie), Kapitel,
   „gesehen“. Kein Quiz, keine Wort-Audios, kein Anki: Das Vokabelblatt steht als HTML auf der Seite und braucht kein Skript.
   Ton-Regeln wie in lektion.js: Der Player lädt nur aus einem Klick-Handler und erst ab dem Termin (L.erschienen); er ist eine
   Tonquelle „video“ (über L.tonquelle) und ruft L.exklusiv beim Klick und beim Abspielen (Wachen: ton_wache, EINE_TONQUELLE). */
(function () {
  'use strict';
  const L = window.Lernstand, D = L.daten, $ = s => document.querySelector(s);
  const F = D.folgen.find(f => f.id === document.body.dataset.folge);
  let player = null, uhr = null, maxZeit = 0, gemerktUm = 0;
  // Folgenseite ohne Player oder ohne Lernstand-Eintrag: nichts zu tun
  const box = $('#player');
  if (!F || !box) return;

  // ---------------------------------------------------------------- Video: Klick zum Laden
  function laden(start) {
    if (!L.erschienen(F.id)) return;
    L.exklusiv('video');   // Klick: andere Quellen stoppen
    if (player) { start != null && (player.seekTo(start, true), player.playVideo()); return; }
    box.innerHTML = '<div id="yt"></div>';
    window.onYouTubeIframeAPIReady = () => {
      player = new YT.Player('yt', {
        host: 'https://www.youtube-nocookie.com', videoId: box.dataset.youtube,
        playerVars: { rel: 0, playsinline: 1, modestbranding: 1, start: Math.floor(start || 0) },
        events: { onReady: e => e.target.playVideo(),
          onStateChange: e => { if (e.data === 1) { L.exklusiv('video'); laufen(); } else stopp(); } }
      });
    };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s);
  }
  const gemerkt = L.videoZeit(F.id), fortsetzen = gemerkt > 15 && gemerkt < (F.dauer || 1e9) * .95;
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  if (fortsetzen) box.querySelector('.laden .knopf').textContent = `Weiter ab ${mmss(gemerkt)}`;
  box.querySelector('.laden').addEventListener('click', () => laden(fortsetzen ? gemerkt : 0));
  // Eine-Tonquelle-Regel: Startet eine andere Quelle, pausiert das Video (Promise erst, wenn der Player steht, höchstens 800 ms)
  L.tonquelle('video', () => new Promise(fertig => {
    const st = () => (player && player.getPlayerState ? player.getPlayerState() : -1);
    if (!player || !player.pauseVideo || (st() !== 1 && st() !== 3)) return fertig();
    player.pauseVideo(); const t0 = Date.now();
    const w = setInterval(() => { if ((st() !== 1 && st() !== 3) || Date.now() - t0 > 800) { clearInterval(w); fertig(); } }, 40);
  }));
  document.querySelectorAll('[data-zeit]').forEach(b => b.addEventListener('click', () => { laden(+b.dataset.zeit); box.scrollIntoView({ behavior: 'smooth', block: 'center' }); }));
  function laufen() { stopp(); uhr = setInterval(pruefeZeit, 250); L.aktivitaet(F.id, 'player'); }
  function stopp() { clearInterval(uhr); uhr = null; }
  function pruefeZeit() {
    const t = player.getCurrentTime(), dur = player.getDuration() || F.dauer;
    if (Math.abs(t - gemerktUm) >= 5) { gemerktUm = t; L.videoMerken(F.id, t >= dur * .97 ? 0 : t); }
    if (t > maxZeit && t - maxZeit < 2) maxZeit = t;      // nur zusammenhängend Gesehenes zählt
    if (dur && maxZeit >= dur * .9 && !L.folge(F.id).gesehen) gesehenMerken();
  }

  // ---------------------------------------------------------------- Folge gesehen / Stempel (ohne Quiz: gesehen = geschafft)
  function gesehenMerken() { const f = L.folge(F.id); if (!f.gesehen) { f.gesehen = true; L.folgeSetzen(F.id, f); L.einheit(); } stempelZeigen(); }
  $('#gesehen').addEventListener('click', () => { L.aktivitaet(F.id, 'kapitel'); gesehenMerken(); });
  function stempelZeigen() {
    const f = L.folge(F.id), el = $('#stempel-stand');
    el.innerHTML = f.stempel ? `<span class="stempel">Folge ${F.nr}<small>geschafft</small></span>`
      : '<p class="muted">Für den Stempel in deinem Heft: Folge ansehen.</p>';
    $('#gesehen').hidden = f.gesehen || !L.erschienen(F.id);
  }
  stempelZeigen();
  document.addEventListener('folgen', stempelZeigen);     // Sendetermin erreicht, während die Seite offen ist
  if (!L.speicherOk) $('#speicher-hinweis').hidden = false;
})();
