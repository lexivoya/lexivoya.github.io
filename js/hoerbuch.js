/* Lexivoya · Hörbuch-Player mit Teleprompter (Website-Auftrag W2, Andreas Reinert 2026-12-06; Design «SALTED Mitlesen», abgenommen
   05.12.2026). Zeiten aus der fertigen Tonspur (VTT je Hörbuch-Einheit), nie geschätzt.
   Ton-Regeln (CLAUDE.md): nur <audio> (nie Web Audio), erst nach einem echten Klick (L.tonErlaubt), immer nur EINE Tonquelle
   (L.tonquelle/L.exklusiv), kein Autoplay, keine Schleife, nichts setzt sich von selbst fort; «Nächste Folge» ist nur ein Knopf.
   Bewusst anders als die übrigen Quellen: Das Hörbuch spielt bei gesperrtem Bildschirm weiter (darum der eigene Player statt YouTube,
   Entscheid Andreas 05.12.2026) und lässt sich über die Medien-Tasten des Geräts (Media Session) bedienen. Beim Verlassen der Seite
   (pagehide) verstummt es.
   Beide Sprachen auf beiden Seiten (Nachtrag W3, 07.12.2026): Standard ist die Lernsprache der Welt (data-hb-standard); «Hörbuch
   English / Deutsch» schaltet im selben Player um (gleiche Folge, gleicher Satz, ohne Ton bis zum nächsten Klick). Die Wahl merkt sich
   das Gerät je Welt (localStorage, try/catch). Kommt man über einen Sprunganker (#folge-N:ID, z. B. aus dem E-Book), gilt der Standard. */
(function () {
  'use strict';
  const L = window.Lernstand;
  const root = document.querySelector('.hb');
  if (!root || !L) return;
  const $ = id => document.getElementById(id);
  const ui = root.dataset.hbUi, standard = root.dataset.hbStandard || root.dataset.hbShow, staffel = root.dataset.hbStaffel;
  const SPRACHEN = ['en', 'de'].filter(s => root.dataset['hbDaten' + s[0].toUpperCase() + s[1]]);
  const datenVon = s => root.dataset['hbDaten' + s[0].toUpperCase() + s[1]];
  let show = standard, basis = datenVon(standard) || root.dataset.hbDaten;
  const T = ui === 'de'
    ? { folge: 'Folge', weiter: 'Weiterhören', ab: 'ab', naechste: 'Nächste Folge' }
    : { folge: 'Episode', weiter: 'Continue', ab: 'from', naechste: 'Next episode' };
  const FS = 'lexivoya-hoerbuch-schrift', TEMPO = 'lexivoya-hoerbuch-tempo', SPRACHE = 'lexivoya-hoerbuch-sprache-' + ui;
  const speicher = () => 'lexivoya-hoerbuch-' + show;   // Weiterhören je Hörsprache
  const lesen = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const merken = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const reduziert = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let F = null, a = null, cur = -1, follow = true, full = false, showTr = true, programmatic = false, warteT = null, msAktion = -Infinity;
  let zentrierT = null, progT = null;
  let fs = +(lesen(FS) || 24), tempo = +(lesen(TEMPO) || 1), bildIdx = -1, ebene = 0, laufend = false, zuletztGemerkt = 0;
  if (![20, 24, 29].includes(fs)) fs = 24;
  // Tempo-Stufen 0,75 / 1,0 / 1,25 (Auftrag 2026-12-14-01, vorher 0,9/1,1 ohne hörbaren Unterschied); alte Werte → 1,0
  if (![0.75, 1, 1.25].includes(tempo)) tempo = 1;
  let cache = {};

  // ---------------------------------------------------------------- Tonquelle (eine auf der Seite)
  const stopp = () => { if (a && !a.paused) a.pause(); };
  L.tonquelle('hoerbuch-player', stopp);
  addEventListener('pagehide', stopp);                  // Seite verlassen: still (kein Weiterspielen beim Zurückkehren)

  function audio() {
    if (a) return a;
    a = document.createElement('audio');                // erst nach dem ersten Klick im Dokument (vorher kein Abruf)
    a.preload = 'none';
    a.preservesPitch = true; a.mozPreservesPitch = true; a.webkitPreservesPitch = true;   // Tonhöhe bleibt bei jedem Tempo
    a.addEventListener('play', () => {
      // nur direkt nach einer Nutzer-Aktion: Klick/Tipp auf der Seite oder Medien-Taste des Geräts (Media Session)
      if (!L.tonErlaubt() && performance.now() - msAktion > 3000) { a.pause(); return; }
      L.exklusiv('hoerbuch-player');
      laufend = true; knopf(); requestAnimationFrame(schleife);
    });
    a.addEventListener('pause', () => { laufend = false; knopf(); stelleMerken(true); });
    a.addEventListener('ended', () => { laufend = false; knopf(); $('hb-naechste').hidden = !F || !F.naechste; });
    a.addEventListener('loadedmetadata', () => { if (warteT !== null) { a.currentTime = warteT; warteT = null; } update(true); });
    a.addEventListener('ratechange', () => { if (Math.abs(a.playbackRate - tempo) > 0.001) a.playbackRate = tempo; });
    root.appendChild(a);
    return a;
  }
  function quelle(nr) {
    const au = audio(), src = mp3(nr);
    if (au.dataset.nr !== String(nr)) { au.pause(); au.src = src; au.dataset.nr = String(nr); }
    au.playbackRate = tempo; au.defaultPlaybackRate = tempo;
    return au;
  }
  // Der einzige Start aus der Seite: nur aus Klick-Handlern, nur mit L.tonErlaubt()
  function starten(nr) {
    if (!L.tonErlaubt()) return;
    const au = quelle(nr);
    L.exklusiv('hoerbuch-player');
    au.play().catch(() => {});
  }
  const jetzt = () => (a && F && a.dataset.nr === String(F.nr)) ? (warteT !== null ? warteT : a.currentTime) : (F ? F._t || 0 : 0);
  function springen(t) {
    t = Math.max(0, Math.min(t, F ? F.dauer - 0.2 : t));
    if (a && a.dataset.nr === String(F.nr) && a.readyState >= 1) a.currentTime = t; else { warteT = t; F._t = t; }
    update(true);
  }
  const mp3 = nr => document.querySelector(`.hb-folge-knopf[data-folge="${nr}"]`).dataset.mp3;

  // ---------------------------------------------------------------- Daten einer Folge (gleiche Seite, kein Fremd-Request)
  function datenHolen(nr) {
    if (!cache[nr]) {
      const c = cache;   // abgebrochener Abruf (Seite verlassen, Netz weg): nicht im Cache behalten, beim nächsten Mal neu laden
      c[nr] = fetch(`${basis}s${staffel}e${String(nr).padStart(2, '0')}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .catch(e => { delete c[nr]; throw e; });
    }
    return cache[nr];
  }
  async function folgeZeigen(nr, ab, einheit) {
    const d = await datenHolen(nr);
    F = d; F._t = ab || 0; cur = -1; bildIdx = -1;
    if (einheit) { const i = einheitSuchen(einheit); if (i >= 0) F._t = F.einheiten[i][1]; }
    if (!(a && a.dataset.nr === String(nr))) warteT = F._t;
    $('hb-titel').textContent = `${T.folge} ${F.nr} · ${F.titel}`;
    document.querySelectorAll('.hb-folge').forEach(li => li.classList.toggle('aktiv', +li.dataset.nr === F.nr));
    $('hb-kap-liste').innerHTML = F.kapitel.map((k, i) => `<li><button type="button" data-k="${i}"><span class="t">${fmt(k.t)}</span> <span>${esc(k.titel)}</span></button></li>`).join('');
    $('hb-naechste').hidden = true;
    $('hb-play').disabled = false;
    render(); bilder(true);
    if (F.naechste) datenHolen(F.naechste).then(n => n.bilder[0] && vorladen(n.bilder[0])).catch(() => {});   // Bilder der nächsten Folge vorladen (nur Vorrat)
    return F;
  }
  function einheitSuchen(id) {
    const ids = F.einheiten.map(e => e[0]);
    const basisId = id.replace(/[a-z]$/, '');
    return [id, id + 'a', basisId].map(x => ids.indexOf(x)).find(i => i >= 0) ?? -1;
  }

  // ---------------------------------------------------------------- Teleprompter (Entwurf «SALTED Mitlesen»)
  function render() {
    if (!F) return;
    let kopf = '';
    $('hb-lines').innerHTML = F.einheiten.map((u, i) => {
      if (u[5] !== null) kopf = u[5];
      const tr = !showTr ? '' : `<p class="tr${u[5] === null ? ' fort' : ''}" lang="${show === 'en' ? 'de' : 'en'}">${esc(u[5] === null ? kopf : u[5])}</p>`;
      return `<div class="u" data-i="${i}" data-id="${esc(u[0])}"><p lang="${show}">${esc(u[4])}</p>${tr}${u[3] ? `<span class="id">${esc(u[3])}</span>` : ''}</div>`;
    }).join('');
    document.documentElement.style.setProperty('--hb-fs', fs + 'px');
    cur = -1; update(true);
  }
  function index(t) {
    const E = F.einheiten; let i = 0;
    for (let k = 0; k < E.length; k++) { if (E[k][1] <= t + 0.001) i = k; else break; }
    return i;
  }
  function update(force) {
    if (!F) return;
    const t = jetzt(), d = F.dauer;
    $('hb-fill').style.width = (Math.min(1, t / d) * 100) + '%';
    $('hb-time').textContent = fmt(t) + ' / ' + fmt(d);
    const rail = $('hb-rail'); rail.setAttribute('aria-valuemax', Math.round(d)); rail.setAttribute('aria-valuenow', Math.round(t));
    rail.setAttribute('aria-valuetext', fmt(t));
    bilder(false);
    const i = index(t);
    if (i === cur && !force) return;
    cur = i;
    const els = [...$('hb-lines').children];
    els.forEach((e, k) => { e.classList.toggle('on', k === i); e.classList.toggle('near', Math.abs(k - i) === 1); });
    requestAnimationFrame(zentrieren);
    clearTimeout(zentrierT); zentrierT = setTimeout(zentrieren, 650);   // nach dem Auf-/Zuklappen der Übersetzungen (0,6 s) endgültig
  }
  function zentrieren() {
    const e = $('hb-lines').children[cur]; if (!e || !e.classList.contains('u')) return;
    if (!full) {                                         // Fenster selbst nie verschoben (Fokus/Suche können overflow:hidden scrollen)
      const v = $('hb-view'); if (v.scrollTop) v.scrollTop = 0;
      $('hb-lines').style.transform = `translateY(${v.clientHeight / 2 - (e.offsetTop + e.offsetHeight / 2)}px)`;
    }
    else if (follow) {                                   // nur das Textfenster scrollt, nie die Seite (Handy: Player bleibt stehen)
      const v = $('hb-view'), ziel = Math.max(0, e.offsetTop + e.offsetHeight / 2 - v.clientHeight / 2);
      if (Math.abs(v.scrollTop - ziel) < 2) return;
      eigenesScrollen(); v.scrollTo({ top: ziel, behavior: reduziert ? 'auto' : 'smooth' });
    }
  }
  // Scrollen durch den Player selbst (weiches Scrollen kann > 0,7 s dauern): solange es weiterläuft, zählt es nicht als Nutzer-Scrollen
  function eigenesScrollen() { programmatic = true; clearTimeout(progT); progT = setTimeout(() => { programmatic = false; }, 700); }
  function schleife() { if (!laufend) return; update(false); stelleMerken(false); requestAnimationFrame(schleife); }

  // ---------------------------------------------------------------- Bilder (Titelkarte + Schlüsselbilder, sanft überblendet)
  function vorladen(b) { const i = new Image(); i.src = b.src; }
  function bilder(sofort) {
    if (!F || !F.bilder.length) return;
    const t = jetzt();
    let i = F.bilder.findIndex(b => t >= b.ab && t < b.bis); if (i < 0) i = t < F.bilder[0].ab ? 0 : F.bilder.length - 1;
    if (i === bildIdx && !sofort) return;
    bildIdx = i; const b = F.bilder[i], box = $('hb-bilder');
    if (!box.children.length) box.innerHTML = '<img alt="" decoding="async"><img alt="" decoding="async">';
    const imgs = box.children; ebene = sofort ? 0 : 1 - ebene;
    const neu = imgs[ebene], alt = imgs[1 - ebene];
    neu.alt = b.alt; neu.classList.toggle('karte', !!b.titelkarte);
    box.parentElement.classList.toggle('titelkarte', !!b.titelkarte);   // Titelkarte trägt Titel + KI-Hinweis selbst: Unterschrift weg
    if (b.klein) { neu.srcset = `${b.klein} 960w, ${b.src} 1920w`; neu.sizes = '(max-width: 980px) 100vw, 980px'; } else { neu.removeAttribute('srcset'); }
    neu.src = b.src;
    neu.classList.add('sicht'); alt.classList.remove('sicht'); alt.alt = '';
    if (sofort) { neu.style.transition = 'none'; alt.style.transition = 'none'; requestAnimationFrame(() => { neu.style.transition = ''; alt.style.transition = ''; }); }
    const n = F.bilder[i + 1]; if (n) vorladen(n);
    sitzung(b);
  }

  // ---------------------------------------------------------------- Sperrbildschirm: Titel und Bild (Media Session API)
  function sitzung(b) {
    if (!('mediaSession' in navigator) || !F) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: `${T.folge} ${F.nr} · ${F.titel}`, artist: 'Lexivoya NOIR', album: 'SALTED',
        artwork: [b && b.klein ? { src: b.klein, sizes: '960x540', type: 'image/webp' } : null, b ? { src: b.src, sizes: '1920x1080', type: 'image/webp' } : null].filter(Boolean) });
    } catch (e) {}
  }
  if ('mediaSession' in navigator) {
    const h = (art, f) => { try { navigator.mediaSession.setActionHandler(art, f); } catch (e) {} };
    // Medien-Taste des Geräts = ausdrückliche Nutzer-Aktion (Sperrbildschirm, Kopfhörer); nie ohne laufende oder pausierte Folge
    h('play', () => { if (!a || !a.src) return; msAktion = performance.now(); L.exklusiv('hoerbuch-player');
      a.play().catch(() => {}); });
    h('pause', () => stopp());
    h('seekbackward', e => springen(jetzt() - ((e && e.seekOffset) || 10)));
    h('seekforward', e => springen(jetzt() + ((e && e.seekOffset) || 10)));
  }

  // ---------------------------------------------------------------- Weiterhören ab Stelle (nach Klick)
  function stelleMerken(sofort) {
    if (!F || !a || a.dataset.nr !== String(F.nr)) return;
    const n = performance.now();
    if (!sofort && n - zuletztGemerkt < 5000) return;
    zuletztGemerkt = n; merken(speicher(), { nr: F.nr, t: Math.round(a.currentTime * 10) / 10 });
  }
  function weiterKnopf() {
    const s = lesen(speicher()), b = $('hb-weiter');
    const ok = s && document.querySelector(`.hb-folge-knopf[data-folge="${s.nr}"]`) && s.t > 5;
    b.hidden = !ok;
    if (ok) { b.textContent = `${T.weiter}: ${T.folge} ${s.nr} ${T.ab} ${fmt(s.t)}`; b.dataset.nr = s.nr; b.dataset.t = s.t; }
  }

  // ---------------------------------------------------------------- Bedienung
  function knopf() {
    const p = $('hb-play'), an = laufend;
    $('hb-pi').setAttribute('d', an ? 'M5 3h3.5v14H5zM11.5 3H15v14h-3.5z' : 'M5 3 L17 10 L5 17Z');
    p.setAttribute('aria-label', an ? p.dataset.lPause : p.dataset.lSpielen);
  }
  $('hb-play').addEventListener('click', () => {
    if (!F) return;
    if (a && !a.paused && a.dataset.nr === String(F.nr)) { a.pause(); return; }
    if (!(a && a.dataset.nr === String(F.nr))) warteT = F._t || 0;
    starten(F.nr);
  });
  $('hb-rew').addEventListener('click', () => springen(jetzt() - 10));
  $('hb-rail').addEventListener('click', e => { if (!F) return; const r = e.currentTarget.getBoundingClientRect(); springen((e.clientX - r.left) / r.width * F.dauer); });
  $('hb-rail').addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); springen(jetzt() + (e.key === 'ArrowLeft' ? -10 : 10)); }
  });
  $('hb-lines').addEventListener('click', e => {
    const u = e.target.closest('.u'); if (!u || !F) return;
    follow = true; $('hb-back').hidden = true;
    springen(F.einheiten[+u.dataset.i][1] + 0.01);
    if (!(a && !a.paused && a.dataset.nr === String(F.nr))) starten(F.nr);
  });
  $('hb-kap-liste').addEventListener('click', e => {
    const b = e.target.closest('button[data-k]'); if (!b || !F) return;
    follow = true; $('hb-back').hidden = true;
    springen(F.kapitel[+b.dataset.k].t);
    if (!(a && !a.paused && a.dataset.nr === String(F.nr))) starten(F.nr);
  });
  $('hb-weiter').addEventListener('click', e => {
    const b = e.currentTarget, nr = +b.dataset.nr, t = +b.dataset.t;
    if (F && F.nr === nr) { springen(t); starten(nr); return; }
    warteT = t; starten(nr);                             // Ton sofort im Klick (iOS), Text folgt
    folgeZeigen(nr, t).then(() => { if (a && a.readyState >= 1) a.currentTime = t; });
  });
  function folgeKlick(nr) {
    if (F && F.nr === nr) { if (!(a && !a.paused && a.dataset.nr === String(nr))) starten(nr); return; }
    warteT = 0; starten(nr);                             // Klick auf eine Folge: diese Folge von vorn, Ton sofort im Klick (iOS)
    folgeZeigen(nr, 0);
    history.replaceState(null, '', '#folge-' + nr);
    $('hb-player').scrollIntoView({ block: 'start', behavior: reduziert ? 'auto' : 'smooth' });
  }
  document.querySelectorAll('.hb-folge-knopf').forEach(b => b.addEventListener('click', () => folgeKlick(+b.dataset.folge)));
  $('hb-naechste').addEventListener('click', () => { if (F && F.naechste) folgeKlick(F.naechste); });
  function seg(id, fn) {
    $(id).addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      [...$(id).children].forEach(x => x.setAttribute('aria-pressed', String(x === b))); fn(b.dataset.v);
    });
  }
  const segSetzen = (id, v) => [...$(id).children].forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === String(v))));
  seg('hb-tr', v => { showTr = v === '1'; render(); });
  seg('hb-fs', v => { fs = +v; merken(FS, fs); render(); });
  seg('hb-tempo', v => { tempo = +v; merken(TEMPO, tempo); if (a) { a.playbackRate = tempo; a.defaultPlaybackRate = tempo; } });
  segSetzen('hb-fs', fs); segSetzen('hb-tempo', tempo);
  $('hb-full').addEventListener('click', () => {
    full = !full; $('hb-prompt').classList.toggle('full', full);
    $('hb-full').textContent = full ? $('hb-full').dataset.lMit : $('hb-full').dataset.lGanz;
    follow = true; $('hb-back').hidden = true; update(true);
  });
  const loesen = () => { if (full) { follow = false; programmatic = false; $('hb-back').hidden = false; } };   // Nutzer scrollt selbst
  $('hb-view').addEventListener('scroll', () => { if (programmatic) eigenesScrollen(); else loesen(); });
  for (const t of ['wheel', 'touchmove']) $('hb-view').addEventListener(t, loesen, { passive: true });
  $('hb-back').addEventListener('click', () => { follow = true; $('hb-back').hidden = true; update(true); });
  addEventListener('resize', () => update(true));
  // Übersetzung fertig auf-/zugeklappt (auch wenn das Gerät gerade langsam ist): Satz endgültig in die Mitte
  $('hb-lines').addEventListener('transitionend', e => { if (e.propertyName === 'max-height') zentrieren(); });
  // Sprache wechseln (Hörbuch English/Deutsch) im selben Player: gleiche Folge, gleicher Satz, still bis zum nächsten Klick
  function spracheSetzen(s) {
    if (!SPRACHEN.includes(s)) return;
    segSetzen('hb-sprache', s);
    $('hb-tipp').hidden = s === $('hb-tipp').dataset.v;  // Hinweis nur, solange die Lernsprache läuft
    root.dataset.hbShow = s;
    document.querySelectorAll('.hb-folge-knopf').forEach(b => {
      b.dataset.mp3 = b.dataset['mp3' + s[0].toUpperCase() + s[1]];
      const ti = b.querySelector('.hb-folge-titel > span'); ti.textContent = ti.dataset['titel' + s[0].toUpperCase() + s[1]]; ti.lang = s;
    });
    if (s === show) return null;
    stelleMerken(true); stopp(); if (a) a.dataset.nr = '';   // Stelle der alten Sprache merken; neue Quelle erst beim nächsten Klick
    show = s; basis = datenVon(s); cache = {};
    return F ? { nr: F.nr, id: F.einheiten[Math.max(cur, 0)][0] } : null;
  }
  $('hb-sprache').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]'); if (!b) return;
    merken(SPRACHE, b.dataset.v);
    const stelle = spracheSetzen(b.dataset.v);
    if (stelle) folgeZeigen(stelle.nr, 0, stelle.id).then(weiterKnopf);
  });

  // ---------------------------------------------------------------- Start: Folge aus der Adresse, sonst die gemerkte, sonst die erste
  const m = location.hash.match(/^#folge-(\d+)(?::([\w-]+))?$/);
  const gewaehlt = lesen(SPRACHE);
  // Sprunganker auf einen Satz (#folge-N:ID, aus dem E-Book): Standardsprache, denn der Text der Anker ist in ihr; sonst die gemerkte Wahl
  spracheSetzen(!(m && m[2]) && SPRACHEN.includes(gewaehlt) ? gewaehlt : standard);
  const s = lesen(speicher());
  const vorhanden = nr => !!document.querySelector(`.hb-folge-knopf[data-folge="${nr}"]`);
  const erste = +document.querySelector('.hb-folge-knopf').dataset.folge;
  const nr0 = m && vorhanden(+m[1]) ? +m[1] : (s && vorhanden(s.nr) ? s.nr : erste);
  folgeZeigen(nr0, m ? 0 : (s && s.nr === nr0 ? s.t : 0), m && m[2]).then(weiterKnopf);
  if (m) $('hb-player').scrollIntoView({ block: 'start' });
  L.hoerbuch = { daten: () => F, audio: () => a, index: () => cur, sprache: () => show };  // für die Browser-Tests (hoerbuchtest.mjs)
})();
