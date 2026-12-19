/* Lexivoya · Lektionsseite: Video (erst nach Klick, youtube-nocookie), Quiz an den Zeitmarken, Vokabeln, Schreibtest.
   Menü-Konzept v2: Jede Bearbeitung merkt Kurs, Folge und Abschnitt (L.aktivitaet) für „Weiterlernen“; das Video setzt an
   der zuletzt gesehenen Stelle fort.
   Beide Welten (Auftrag 2026-12-18-04): CHINWAG-Lektion und SCHNACK-Episode laufen über dieses eine Skript (vorher schnack.js). Texte in T,
   Anker der Abschnitte in ANKER; «Add to notebook» gibt es nur in der englischen Welt (im deutschen Heft stehen die Wörter von selbst). */
(function () {
  'use strict';
  const L = window.Lernstand, D = L.daten, $ = s => document.querySelector(s);
  const F = D.folgen.find(f => f.id === document.body.dataset.folge);
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const EN = L.welt === 'en';
  const ANKER = EN ? { video: 'medium', quiz: 'quiz', schreiben: 'writing', woerter: 'words' } : { video: 'player', quiz: 'quiz-abschnitt', schreiben: 'ueben', woerter: 'woerter' };
  const T = EN ? { ab: t => `Watch from ${t}`, weiterAb: t => `Continue from ${t}`, imVideo: 'Back to the video', frage: (a, b) => `Quiz · Question ${a} of ${b}`, richtig: 'Correct!', falsch: 'Not quite.',
      spaeter: 'This question will come back later.', weiter: 'Next', antwort: t => `Watch the answer in the video (${t})`, von: 'of', quiz: 'Quiz', wdh: 'Review',
      stand: (a, b) => `${a} of ${b} questions answered`, offen: n => ` · ${n} to repeat`, alle: ' · all correct last time', keine: 'No question answered yet.',
      stempel: n => `Episode ${n}<small>completed</small>`, fuer: (g, q, n) => `For the stamp in your notebook: watch the episode${g} and answer all ${n} quiz questions${q}.` }
    : { ab: t => `Ab ${t} ansehen`, weiterAb: t => `Weiter ab ${t}`, imVideo: 'Weiter im Video', frage: (a, b) => `Quiz · Frage ${a} von ${b}`, richtig: 'Richtig!', falsch: 'Nicht ganz.',
      spaeter: 'Diese Frage kommt später noch einmal.', weiter: 'Weiter', antwort: t => `Antwort im Video ansehen (${t})`, von: 'von', quiz: 'Quiz', wdh: 'Wiederholung',
      stand: (a, b) => `${a} von ${b} Fragen beantwortet`, offen: n => ` · ${n} zum Wiederholen`, alle: ' · alle zuletzt richtig', keine: 'Noch keine Frage beantwortet.',
      stempel: n => `Folge ${n}<small>geschafft</small>`, fuer: (g, q, n) => `Für den Stempel in deinem Heft: Folge ansehen${g} und alle ${n} Quizfragen beantworten${q}.` };
  let player = null, uhr = null, gefragt = new Set(), maxZeit = 0;

  // ---------------------------------------------------------------- Video: Klick zum Laden
  const box = $('#player');
  // Folgen zeitgesteuert (Andreas Reinert 2026-11-26): vor dem Sendetermin zeigt der Player nur das Thumbnail mit
  // „Erscheint …“; ab dem Termin den Play-Knopf. Erst der Klick lädt den Player; vorher geht kein Request an YouTube.
  function laden(start) {
    if (!L.erschienen(F.id)) return;
    L.exklusiv('video');   // Klick: andere Quellen stoppen
    if (player) { start != null && (player.seekTo(start, true), player.playVideo()); return; }
    box.innerHTML = '<div id="yt"></div>';
    window.onYouTubeIframeAPIReady = () => {
      player = new YT.Player('yt', {
        host: 'https://www.youtube-nocookie.com', videoId: box.dataset.youtube,
        playerVars: { rel: 0, playsinline: 1, modestbranding: 1, ...(EN ? { hl: 'en', cc_lang_pref: 'en' } : {}), start: Math.floor(start || 0) },
        events: { onReady: e => e.target.playVideo(),
          onStateChange: e => { if (e.data === 1) { L.exklusiv('video'); laufen(); } else stopp(); } }   // Video startet → Übungs-Audio stoppt
      });
    };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.append(s);
  }
  const gemerkt = L.videoZeit(F.id), fortsetzen = gemerkt > 15 && gemerkt < (F.dauer || 1e9) * .95;
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  // Sprungmarke «#t=<Sekunden>» (Kapiteltest «Wiederholen ab m:ss», Nachtrag 08.12.2026): nur Startzeit für den Klick auf Play.
  // Der Player lädt weiterhin erst nach dem Klick (nie Ton ohne Klick); der Knopf zeigt «Ab m:ss ansehen». Ein gültiger Anker hat
  // Vorrang vor der gemerkten Stelle.
  const sprung = () => { const m = /^#t=(\d{1,5})$/.exec(location.hash); const t = m ? +m[1] : null; return t != null && t < (F.dauer || 1e9) ? t : null; };
  const startZeit = () => { const t = sprung(); return t != null ? t : fortsetzen ? gemerkt : 0; };
  const knopfText = () => {
    const k = box.querySelector('.laden .knopf'); if (!k) return;
    if (!k.dataset.text) k.dataset.text = k.textContent;
    const t = sprung(); k.textContent = t != null ? T.ab(mmss(t)) : fortsetzen ? T.weiterAb(mmss(gemerkt)) : k.dataset.text;
  };
  knopfText();
  if (sprung() != null) box.scrollIntoView({ block: 'center' });
  addEventListener('hashchange', () => { knopfText(); if (sprung() != null) box.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  box.querySelector('.laden').addEventListener('click', () => laden(startZeit()));
  // Eine-Tonquelle-Regel: Das Video pausiert, sobald eine andere Quelle startet (Aufnahme, Vorbild, Wort). Das Promise löst
  // sich erst, wenn der Player wirklich steht (höchstens 800 ms), damit kein Video-Ton in eine Aufnahme läuft.
  L.tonquelle('video', () => new Promise(fertig => {
    const st = () => (player && player.getPlayerState ? player.getPlayerState() : -1);
    if (!player || !player.pauseVideo || (st() !== 1 && st() !== 3)) return fertig();
    player.pauseVideo(); const t0 = Date.now();
    const uhr = setInterval(() => { if ((st() !== 1 && st() !== 3) || Date.now() - t0 > 800) { clearInterval(uhr); fertig(); } }, 40);
  }));
  document.querySelectorAll('[data-zeit]').forEach(b => b.addEventListener('click', () => { laden(+b.dataset.zeit); box.scrollIntoView({ behavior: 'smooth', block: 'center' }); }));
  // Mitlesen-Entwurf (mitlesen.js, Schalter CHINWAG_MITLESEN): liest die Videozeit; Springen per Klick-Handler hier (Ton-Wache: Player-Laden nur aus Klicks)
  L.videoJetzt = () => (player && player.getCurrentTime ? player.getCurrentTime() : null);
  const mlZeilen = document.getElementById('ml-lines');   // Tipp auf einen Satz = wie ein Kapitel-Knopf (Klick → Video springt)
  if (mlZeilen) mlZeilen.addEventListener('click', e => { const u = e.target.closest('[data-t]'); if (u) laden(+u.dataset.t); });
  let gemerktUm = 0;
  function laufen() { stopp(); uhr = setInterval(pruefeZeit, 250); L.aktivitaet(F.id, ANKER.video); }
  function stopp() { clearInterval(uhr); uhr = null; }
  function pruefeZeit() {
    const t = player.getCurrentTime(), dur = player.getDuration() || F.dauer;
    if (Math.abs(t - gemerktUm) >= 5) { gemerktUm = t; L.videoMerken(F.id, t >= dur * .97 ? 0 : t); }
    if (t > maxZeit && t - maxZeit < 2) maxZeit = t;      // nur zusammenhängend Gesehenes zählt (kein Vorspulen ans Ende)
    for (const q of F.quiz) {
      if (t < q.t - 5) gefragt.delete(q.id);             // zurückgespult: Frage darf wieder kommen
      if (!gefragt.has(q.id) && t >= q.t && t < q.t + 4) { gefragt.add(q.id); player.pauseVideo(); zeigeFrage(q, () => { qbox.hidden = true; player.playVideo(); }, null, T.imVideo); return; }
    }
    if (dur && maxZeit >= dur * .9 && !L.folge(F.id).gesehen) { const f = L.folge(F.id); f.gesehen = true; L.folgeSetzen(F.id, f); L.einheit(); stempelZeigen(); }
  }

  // ---------------------------------------------------------------- Quiz
  const qbox = $('[data-quizbox]');
  function zeigeFrage(q, weiter, info, knopf) {
    qbox.hidden = false;
    qbox.innerHTML = `<p class="nr">${info || T.frage(F.quiz.indexOf(q) + 1, F.quiz.length)}</p><p class="frage">${esc(q.frage)}</p>
      <div class="optionen">${q.optionen.map((o, i) => `<button type="button" data-i="${i}"><b>${'ABC'[i]}</b><span${q.lang ? ` lang="${q.lang[i]}"` : ''}>${esc(o)}</span></button>`).join('')}</div>
      <div class="rueckmeldung" aria-live="polite"></div>`;
    qbox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    qbox.querySelectorAll('.optionen button').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.i, ok = i === q.richtig;
      L.quizAntwort(F.id, q.id, ok); L.aktivitaet(F.id, ANKER.quiz);
      qbox.querySelectorAll('.optionen button').forEach((x, j) => { x.disabled = true; if (j === q.richtig) x.classList.add('richtig'); else if (j === i) x.classList.add('falsch'); });
      qbox.querySelector('.rueckmeldung').innerHTML = (ok ? `<span class="gut">${T.richtig}</span> ` : `<span class="schlecht">${T.falsch}</span> ${T.spaeter} `) +
        esc(q.erklaerung) + `<div class="zeile-knoepfe"><button class="btn btn-primary btn-klein" type="button">${knopf || T.weiter}</button>` +
        (!knopf && L.erschienen(F.id) ? `<button class="btn btn-ghost btn-klein q-video" type="button">${T.antwort(mmss(q.t))}</button>` : '') + '</div>';
      const vb = qbox.querySelector('.q-video');          // Auflösung im Film: 5 s nach der Frage (Denkpause 6 s), damit das Video nicht erneut fragt
      if (vb) vb.addEventListener('click', () => { gefragt.add(q.id); laden(Math.ceil(q.t) + 4); box.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
      const wb = qbox.querySelector('.rueckmeldung button'); wb.focus();
      wb.addEventListener('click', () => { if (typeof weiter === 'function') weiter(); else { qbox.hidden = true; } quizStand(); stempelZeigen(); });
    }));
  }
  // Quiz ohne Video, und Wiederholung falsch beantworteter Fragen (bis sie sitzen)
  function runde(fragen, titel) {
    let i = 0;
    const naechste = () => { if (i >= fragen.length) { qbox.hidden = true; L.einheit(); quizStand(); stempelZeigen(); return; }
      const q = fragen[i++]; zeigeFrage(q, naechste, `${titel} · ${i} ${T.von} ${fragen.length}`); };
    naechste();
  }
  $('#quiz-ohne-video').addEventListener('click', () => runde(F.quiz, T.quiz));
  $('#quiz-wiederholen').addEventListener('click', () => runde(L.quizFehler(F.id).map(id => F.quiz.find(q => q.id === id)), T.wdh));
  function quizStand() {
    const f = L.folge(F.id), beantwortet = F.quiz.filter(q => f.quiz[q.id]).length, fehler = L.quizFehler(F.id).length;
    $('#quiz-stand').textContent = beantwortet ? T.stand(beantwortet, F.quiz.length) + (fehler ? T.offen(fehler) : T.alle) : T.keine;
    $('#quiz-wiederholen').hidden = !fehler;
  }

  // ---------------------------------------------------------------- Folge gesehen / Stempel
  $('#gesehen').addEventListener('click', () => { L.aktivitaet(F.id, ANKER.quiz); const f = L.folge(F.id); if (!f.gesehen) { f.gesehen = true; L.folgeSetzen(F.id, f); L.einheit(); } stempelZeigen(); });
  function stempelZeigen() {
    const f = L.folge(F.id), el = $('#stempel-stand');
    if (f.stempel) el.innerHTML = `<span class="stempel">${T.stempel(F.nr)}</span>`;
    else el.innerHTML = `<p class="muted">${T.fuer(f.gesehen ? ' ✓' : '', F.quiz.every(q => f.quiz[q.id]) ? ' ✓' : '', F.quiz.length)}</p>`;
    $('#gesehen').hidden = f.gesehen || !L.erschienen(F.id);
  }

  // ---------------------------------------------------------------- Vokabeln anhören, Schreibtest
  document.querySelectorAll('.hoer-knopf[data-src]').forEach(b => b.addEventListener('click', () => L.abspielen(b.dataset.src, b)));
  $('#schreibtest-start').addEventListener('click', () => {
    if (EN) { L.notizHinzu(F.woerter); notizZeigen(); }   // geübte Wörter gehören ins Notebook (dort kommt die Wiederholung)
    L.aktivitaet(F.id, ANKER.schreiben); L.schreibtest($('#schreibtest'), F.woerter); });

  // ---------------------------------------------------------------- «Add to notebook» (englische Welt): alle Wörter der Episode in «My notebook»
  const nz = $('[data-notiz-folge]');
  function notizZeigen() {
    if (!nz || !nz.querySelector('[data-notiz]') || !F.woerter.every(L.inNotiz)) return;
    nz.querySelector('[data-notiz]').hidden = true;
    nz.querySelector('.notiz-stand').innerHTML = `✓ All ${F.woerter.length} words are in your notebook. <a href="/en/notebook/#review">Practise them in My notebook →</a>`;
  }
  if (EN && nz) { nz.querySelector('[data-notiz]').addEventListener('click', () => { L.notizHinzu(F.woerter); L.aktivitaet(F.id, ANKER.woerter); notizZeigen(); }); notizZeigen(); }

  quizStand(); stempelZeigen();
  document.addEventListener('folgen', stempelZeigen);     // Sendetermin erreicht, während die Seite offen ist
  if (!L.speicherOk) $('#speicher-hinweis').hidden = false;
})();
