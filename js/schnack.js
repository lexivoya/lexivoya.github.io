/* Lexivoya · SCHNACK-Episodenseite (Lernstand: nur die Videostelle zum Weiterschauen; Quiz und Übung zählen nicht in „Mein Heft“
   der deutschen Welt, das SCHNACK nicht kennt) (englische Welt, Fernauftrag 2026-12-16-02b5): Video (erst nach Klick, youtube-nocookie),
   Kapitel, Wort-Audio (L.abspielen: Tonquelle „wort“, nur direkt nach einem Klick), Quiz wie im Film, Aussprache-Übung
   (Vorbild hören, laut sprechen, selbst einschätzen; keine Aufnahme). Ton-Regeln wie in noir-folge.js: Der Player lädt nur aus
   einem Klick-Handler und erst ab dem Termin (L.erschienen); er ist eine Tonquelle „video“ (L.tonquelle) und ruft L.exklusiv beim
   Klick und beim Abspielen (Wachen: ton_wache, EINE_TONQUELLE in bauen.py). */
(function () {
  'use strict';
  const L = window.Lernstand, D = L.daten, $ = s => document.querySelector(s);
  const F = D.folgen.find(f => f.id === document.body.dataset.folge);
  let player = null, uhr = null, gemerktUm = 0;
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
        playerVars: { rel: 0, playsinline: 1, modestbranding: 1, hl: 'en', cc_lang_pref: 'en', start: Math.floor(start || 0) },
        events: { onReady: e => e.target.playVideo(),
          onStateChange: e => { if (e.data === 1) { L.exklusiv('video'); laufen(); } else stopp(); } }
      });
    };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s);
  }
  const gemerkt = L.videoZeit(F.id), fortsetzen = gemerkt > 15 && gemerkt < (F.dauer || 1e9) * .95;
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  if (fortsetzen) box.querySelector('.laden .knopf').textContent = `Continue from ${mmss(gemerkt)}`;
  box.querySelector('.laden').addEventListener('click', () => laden(fortsetzen ? gemerkt : 0));
  // Eine-Tonquelle-Regel: Startet eine andere Quelle, pausiert das Video (Promise erst, wenn der Player steht, höchstens 800 ms)
  L.tonquelle('video', () => new Promise(fertig => {
    const st = () => (player && player.getPlayerState ? player.getPlayerState() : -1);
    if (!player || !player.pauseVideo || (st() !== 1 && st() !== 3)) return fertig();
    player.pauseVideo(); const t0 = Date.now();
    const w = setInterval(() => { if ((st() !== 1 && st() !== 3) || Date.now() - t0 > 800) { clearInterval(w); fertig(); } }, 40);
  }));
  document.querySelectorAll('[data-zeit]').forEach(b => b.addEventListener('click', () => { laden(+b.dataset.zeit); box.scrollIntoView({ behavior: 'smooth', block: 'center' }); }));
  function laufen() { stopp(); uhr = setInterval(pruefeZeit, 250); }
  function stopp() { clearInterval(uhr); uhr = null; }
  function pruefeZeit() {
    const t = player.getCurrentTime(), dur = player.getDuration() || F.dauer;
    if (Math.abs(t - gemerktUm) >= 5) { gemerktUm = t; L.videoMerken(F.id, t >= dur * .97 ? 0 : t); }
  }

  // ---------------------------------------------------------------- Wort-Audio (Vokabelblatt, Übung): nur nach Klick, eine Quelle
  document.querySelectorAll('.hoer-knopf[data-audio]').forEach(b => b.addEventListener('click', () => L.abspielen(b.dataset.audio, b)));

  // ---------------------------------------------------------------- Quiz (wie im Film): Antwort wählen, Auflösung zeigen
  document.querySelectorAll('[data-quiz]').forEach(q => {
    const loesung = +q.dataset.loesung, fb = q.querySelector('.q-feedback'), auf = q.querySelector('.q-aufloesung');
    q.querySelectorAll('.q-option').forEach(o => o.addEventListener('click', () => {
      const ok = +o.dataset.i === loesung;
      q.querySelectorAll('.q-option').forEach(x => { x.classList.remove('falsch'); x.classList.toggle('richtig', ok && x === o); });
      if (!ok) o.classList.add('falsch');
      fb.textContent = ok ? 'Correct!' : 'Not quite. Try again, or watch the answer in the video.';
      fb.hidden = false; auf.hidden = !ok;
    }));
  });

  // ---------------------------------------------------------------- Aussprache-Übung: selbst einschätzen (nur in diesem Browser)
  const KEY = 'lexivoya.schnack.ueben';
  let marken = {}; try { marken = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { marken = {}; }
  const sichern = () => { try { localStorage.setItem(KEY, JSON.stringify(marken)); } catch (e) {} };
  document.querySelectorAll('[data-ueben]').forEach(li => {
    const id = li.dataset.ueben, gut = li.querySelector('.ue-gut'), noch = li.querySelector('.ue-nochmal');
    const zeigen = () => { gut.setAttribute('aria-pressed', String(marken[id] === 'gut')); noch.setAttribute('aria-pressed', String(marken[id] === 'nochmal')); };
    gut.addEventListener('click', () => { marken[id] = 'gut'; sichern(); zeigen(); });
    noch.addEventListener('click', () => { marken[id] = 'nochmal'; sichern(); zeigen(); });
    zeigen();
  });
  if (!L.speicherOk) $('#speicher-hinweis').hidden = false;
})();
