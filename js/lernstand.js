/* Lexivoya · Lernstand (nur im Browser dieses Geräts, localStorage) + gemeinsame Bausteine.
   Kein Server, keine Cookies, kein Tracking. Export/Import als Datei bleibt auf dem Gerät.
   Wiederholung in Abständen: Leitner-Boxen 0–5. Richtig (wenn fällig) → eine Box weiter; falsch → Box 1, heute wieder fällig.
   Tinte: Box 0 = neu · 1–2 = geübt · ≥ 3 = gefestigt (an drei verschiedenen Tagen richtig abgerufen).
   Menü-Konzept v2 (2026-11-24): „Weiterlernen“ = zuletzt genutzter, nicht abgeschlossener Kurs (S.kurse[serie].zuletzt),
   dort die erste Folge ohne Stempel, an der zuletzt bearbeiteten Stelle. Installierte App (Home-Bildschirm): eigener
   Speicher → einmaliger Hinweis mit dem Export/Import-Weg; Export dort über das Teilen-Menü. */
(function () {
  'use strict';
  // Lernstand je Welt (Auftrag 2026-12-16-02d3b, Befund Andreas Reinert 17.12.2026): die deutsche Welt („Mein Heft“, Englisch lernen)
  // und die englische Welt („My notebook“, SCHNACK: Deutsch lernen) haben je einen eigenen Speicher und mischen nie Wörter.
  const WELT = document.documentElement.lang === 'en' ? 'en' : 'de', EN = WELT === 'en';
  const KEY = EN ? 'lexivoya.en.lernstand.v1' : 'lexivoya.lernstand.v1', THEMA = 'lexivoya.thema';
  const INTERVALL = [0, 1, 2, 4, 8, 16];
  const DATEN = JSON.parse(document.getElementById('lexivoya-daten').textContent);
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const heute = () => iso(new Date());
  const plusTage = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  function woche(d = new Date()) {                      // ISO-Kalenderwoche „2026-W47"
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const tag = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - tag);
    const j = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return `${t.getUTCFullYear()}-W${pad(Math.ceil(((t - j) / 864e5 + 1) / 7))}`;
  }
  const leer = () => ({ version: 1, woerter: {}, folgen: {}, ziel: { proWoche: null, pausen: [], einheiten: {} }, quizFehler: [], aussprache: {}, kurse: {}, video: {}, notiz: {} });
  // Zielsprache der Wörter: Feld, das man schreibt und hört (DE-Welt: en = Englisch; EN-Welt/SCHNACK: de = Deutsch)
  const ZIEL = DATEN.ziel === 'de' ? 'de' : 'en', HILFE = ZIEL === 'de' ? 'en' : 'de';
  const HEFT = EN ? '/en/notebook/' : '/heft/';
  const KURSE = DATEN.kurse, FOLGE = id => DATEN.folgen.find(f => f.id === id);
  // ---------------------------------------------------------------- Folgen nach Sendetermin (Andreas Reinert 2026-11-26)
  // Die Website zeigt nie ein noch nicht veröffentlichtes Video. Sichtbar: alle erschienenen Folgen + höchstens ZWEI
  // angekündigte (Thumbnail + „Erscheint …“, ohne Link). Der Browser vergleicht die Uhrzeit mit dem Termin (plan[].ab, UTC),
  // ohne neuen Bau; das Fenster schiebt sich mit jedem Termin selbst weiter (auch während die Seite offen ist).
  // Gleiche Regel wie sendeplan.fenster() beim Bau. Kein Countdown, nur Umschalten zum Termin.
  const FENSTER = 2;
  const KURS_FOLGEN = Object.fromEntries(KURSE.map(k => [k.serie, k.folgen.slice()]));   // gebaute Lektionsseiten
  const PLAN = id => { for (const k of KURSE) { const e = (k.plan || []).find(x => x.id === id); if (e) return e; } return null; };
  const da = e => !!e && e.video && !!e.ab && Date.now() >= Date.parse(e.ab);   // ohne Termin nie (kein privates Video)
  const erschienen = id => da(PLAN(id));
  function fenster(serie) {
    const plan = ((KURSE.find(k => k.serie === serie) || {}).plan || []).slice().sort((a, b) => a.nr - b.nr);
    const raus = plan.filter(da);
    const kommt = plan.filter(e => !da(e) && e.ab && Date.now() < Date.parse(e.ab)).sort((a, b) => Date.parse(a.ab) - Date.parse(b.ab) || a.nr - b.nr);
    return { erschienen: raus, angekuendigt: EN ? [] : kommt.slice(0, FENSTER) };   // EN: kein Sendeplan (nur die «bald»-Karte aus dem Bau)
  }
  function anwenden() { KURSE.forEach(k => { k.folgen = KURS_FOLGEN[k.serie].filter(erschienen); }); }   // Lernmenü: nur Erschienenes
  anwenden();
  const escH = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Termin in der Ortszeit des Besuchers (Nachtrag Andreas Reinert 2026-11-26). Umgeschaltet wird weiter in absoluter Zeit
  // (plan[].ab mit Zone gegen Date.now()); nur die Anzeige folgt der Browser-Zeitzone, Wochentag und Datum können sich
  // verschieben (Honolulu: „Freitag, 27. November, 22:00“). Weicht der UTC-Versatz des Besuchers zum Termin-Zeitpunkt von
  // Europe/Zurich ab, folgt „(09:00 Schweizer Zeit)“; bei gleichem Versatz (CH, DE, AT …) kein Zusatz. Statisches HTML
  // (ohne JavaScript): Schweizer Zeit mit „(Schweizer Zeit)“ (termin_html in bauen.py).
  const ZUERICH = { timeZone: 'Europe/Zurich' };
  const teile = (t, opt, zone) => Object.fromEntries(new Intl.DateTimeFormat('de', Object.assign({ hourCycle: 'h23' }, opt, zone))
    .formatToParts(t).map(x => [x.type, x.value]));
  const versatz = (t, zone) => {                          // Minuten zu UTC zum Zeitpunkt t (in der Zone bzw. im Browser)
    const z = teile(t, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }, zone);
    return Math.round((Date.UTC(+z.year, +z.month - 1, +z.day, +z.hour % 24, +z.minute) - Math.floor(t / 6e4) * 6e4) / 6e4);
  };
  function terminText(ab) {                               // „Samstag, 28. November, 03:00 (09:00 Schweizer Zeit)“
    const t = Date.parse(ab);
    try {
      const o = teile(t, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
      let s = `${o.weekday}, ${o.day}. ${o.month}, ${o.hour}:${o.minute}`;
      if (versatz(t) !== versatz(t, ZUERICH)) {
        const ch = teile(t, { hour: '2-digit', minute: '2-digit' }, ZUERICH);
        s += ` (${ch.hour}:${ch.minute} Schweizer Zeit)`;
      }
      return s;
    } catch (e) { return null; }                         // ohne Intl: statischer Text (Schweizer Zeit) bleibt stehen
  }
  const terminHtml = ab => `<time class="termin" datetime="${escH(ab)}">${escH(terminText(ab) || '')}</time>`;
  function termineLokal() { document.querySelectorAll('time.termin[datetime]').forEach(el => { const s = terminText(el.getAttribute('datetime')); if (s && el.textContent !== s) el.textContent = s; }); }
  // gleiches HTML wie thumb_html / ankuendigung_html in bauen.py
  const thumbHtml = (pfad, alt, groesse) => `<picture><source type="image/webp" srcset="${pfad}-640.webp 640w, ${pfad}-1280.webp 1280w" sizes="${groesse}">` +
    `<img src="${pfad}-1280.jpg" srcset="${pfad}-640.jpg 640w, ${pfad}-1280.jpg 1280w" sizes="${groesse}" alt="${escH(alt)}" width="1280" height="720" loading="lazy" decoding="async"></picture>`;
  function ankuendigungHtml(k, e) {
    const titel = `${k.sprache} · ${k.niveau} · Folge ${e.nr}` + (e.titel ? ` — ${e.titel}` : '');
    return `<li class="ankuendigung" data-ankuendigung="${e.nr}" aria-disabled="true"><span class="ank-bild">${thumbHtml(e.thumb, titel + ' — Thumbnail', '(max-width:520px) 40vw, 200px')}</span>` +
      `<span class="ank-text"><span class="ank-name">${escH(titel)}</span> <span class="ank-termin">Erscheint ${terminHtml(e.ab)}</span> <span class="bald-stempel" aria-hidden="true">Bald</span></span></li>`;
  }
  // Karte einer erschienenen Folge (Kurse-Seite, Befund Andreas Reinert 2026-12-02): gleiches HTML wie folge_karte_html in bauen.py
  function folgeMetaText(f) {
    const t = [];
    if (f && f.dauer) t.push(`${Math.max(1, Math.round(f.dauer / 60))} ${EN ? 'min' : 'Min.'}`);
    const n = f && f.woerter ? f.woerter.length : 0;
    if (n) t.push(EN ? `${n} new words and phrases` : `${n} ${n === 1 ? 'neues Wort' : 'neue Wörter'}`);
    return t.join(' · ');
  }
  function folgeKarteHtml(e) {
    const meta = folgeMetaText(FOLGE(e.id));
    return `<li class="folge-karte" data-folge-karte="${e.id}"><a class="folge-link" href="${e.url}">` +
      `<span class="fk-bild">${thumbHtml(e.thumb, (EN ? 'Thumbnail episode ' : 'Vorschaubild Folge ') + e.nr, '(max-width:640px) 92vw, 420px')}<span class="fk-play" aria-hidden="true">${EN ? 'Watch' : 'Ansehen'}</span>` +
      `<span class="fk-weiter" hidden></span></span>` +
      `<span class="fk-text"><span class="fk-name">${escH(L.folgeLabel(e.id))}</span>` +
      `<span class="fk-zeile">${meta ? `<span class="fk-meta">${escH(meta)}</span> ` : ''}<span class="folge-status" data-folge="${e.id}"></span></span></span></a></li>`;
  }
  let neuGebaut = false;
  function folgenZeigen() {
    document.querySelectorAll('[data-folge-ab]').forEach(el => {
      const ja = erschienen(el.dataset.folgeAb); el.hidden = !ja;
      if (el.dataset.youtube) { if (ja) el.href = 'https://youtu.be/' + el.dataset.youtube; else el.removeAttribute('href'); }
    });
    document.querySelectorAll('[data-folge-bis]').forEach(el => { el.hidden = erschienen(el.dataset.folgeBis); });
    KURSE.forEach(k => {
      const f = fenster(k.serie), fk = f, n = f.erschienen.length, erste = f.angekuendigt[0];
      document.querySelectorAll(`[data-online="${k.serie}"]`).forEach(el => {
        el.textContent = EN ? `${n} ${n === 1 ? 'episode' : 'episodes'} online` + (k.folgen_geplant ? ` · ${k.folgen_geplant} planned` : '')
          : `${n} ${n === 1 ? 'Folge' : 'Folgen'} online` + (k.folgen_geplant ? ` · ${k.folgen_geplant} geplant` : '');
      });
      document.querySelectorAll(`ol[data-folgenliste="${k.serie}"]`).forEach(ol => {
        // Kursseite mit Stufen (Auftrag 2026-12-15-09): je Kapitel eine Liste, nur mit den Folgen dieses Kapitels
        const nur = ol.dataset.kapitelFolgen != null ? new Set(ol.dataset.kapitelFolgen.split(' ').filter(Boolean)) : null;
        const f = nur ? { erschienen: fk.erschienen.filter(e => nur.has(e.id)), angekuendigt: fk.angekuendigt.filter(e => nur.has(e.id)) } : fk;
        const soll = f.erschienen.map(e => 'e' + e.nr).concat(f.angekuendigt.map(e => 'a' + e.nr)).join(' ');
        const bald = ol.querySelector('[data-bald-karte]');   // SCHNACK: Karte der nächsten Episode ohne Termin, bleibt beim Neurechnen stehen
        const ist = [...ol.children].filter(li => li !== bald).map(li => {
          if (li.dataset.ankuendigung) return 'a' + li.dataset.ankuendigung;
          const s = li.querySelector('[data-folge]'), e = s && PLAN(s.dataset.folge); return 'e' + (e ? e.nr : '?');
        }).join(' ');
        if (soll === ist) return;
        neuGebaut = true;
        ol.innerHTML = f.erschienen.filter(e => e.url).map(folgeKarteHtml)
          .concat(f.angekuendigt.map(e => ankuendigungHtml(k, e))).join('\n');
        if (bald) ol.append(bald);
      });
      document.querySelectorAll(`.vormerk[data-vormerk="${k.serie}"]`).forEach(v => {     // Nächste Folge
        const box = v.closest('#naechste-folge') || v.closest('p.vormerk-zeile') || v;
        let zeigen = !!erste;
        if (box.id === 'naechste-folge') {                  // Lektionsseite: nur auf der neuesten erschienenen Folge
          const neueste = f.erschienen.length ? f.erschienen[f.erschienen.length - 1].id : null;
          zeigen = zeigen && box.dataset.folge === neueste;
          const linie = box.previousElementSibling; if (linie && linie.matches('hr.rule')) linie.hidden = !zeigen;
        }
        box.hidden = !zeigen;
        if (erste) { v.querySelector('.vormerk-name').textContent = `Folge ${erste.nr}`; v.querySelector('.vormerk-termin').innerHTML = '— ' + terminHtml(erste.ab); }
      });
    });
    termineLokal();                                      // jeden Termin in Ortszeit (auch frisch gebaute Karten)
  }
  // Umschalten zum nächsten Termin, auch wenn die Seite offen bleibt (ein Zeitgeber, kein Intervall, kein Countdown)
  function planen() {
    const kuenftig = KURSE.flatMap(k => k.plan || []).map(e => e.ab && Date.parse(e.ab)).filter(t => t && t > Date.now());
    if (!kuenftig.length) return;
    setTimeout(() => { anwenden(); folgenZeigen(); document.dispatchEvent(new CustomEvent('folgen')); document.dispatchEvent(new CustomEvent('lernstand')); planen(); },
      Math.min(Math.min(...kuenftig) - Date.now() + 50, 2147483000));
  }
  const folgenStart = () => { folgenZeigen(); if (neuGebaut) document.dispatchEvent(new CustomEvent('lernstand')); planen(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', folgenStart);
  else folgenStart();
  // Installierte App vom Home-Bildschirm (iOS: navigator.standalone; sonst display-mode) — eigener Speicher, kein Zurück-Knopf
  const APP = (() => { try { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; } catch (e) { return false; } })();
  if (APP) document.documentElement.dataset.app = 'standalone';
  let speicherOk = true;
  function laden() {
    try {
      const s = localStorage.getItem(KEY);
      if (s) return Object.assign(leer(), JSON.parse(s));
      return EN ? umzug() : leer();
    } catch (e) { speicherOk = false; return leer(); }
  }
  // Einmaliger Umzug in die englische Welt (bis 17.12.2026 lag die SCHNACK-Videostelle im deutschen Lernstand und die Übungs-Marken
  // unter lexivoya.schnack.ueben): nur Einträge der Folgen dieser Welt, nichts aus dem deutschen Heft; der deutsche Stand bleibt.
  function umzug() {
    const n = leer(), ids = new Set(DATEN.folgen.map(f => f.id)), woerter = new Set(Object.keys(DATEN.woerter));
    try {
      const alt = JSON.parse(localStorage.getItem('lexivoya.lernstand.v1') || '{}') || {};
      for (const [id, t] of Object.entries(alt.video || {})) if (ids.has(id)) n.video[id] = t;
      const marken = JSON.parse(localStorage.getItem('lexivoya.schnack.ueben') || '{}') || {};
      for (const [id, m] of Object.entries(marken)) if (woerter.has(id) && (m === 'gut' || m === 'nochmal')) n.aussprache[id] = { urteil: m === 'gut' ? 'gut' : 'ueben', datum: heute() };
      if (Object.keys(n.video).length || Object.keys(n.aussprache).length) localStorage.setItem(KEY, JSON.stringify(n));
    } catch (e) {}
    return n;
  }
  let S = laden();
  function sichern() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { speicherOk = false; }
    document.dispatchEvent(new CustomEvent('lernstand'));
  }

  const L = {
    daten: DATEN, heute, woche, welt: WELT, zielFeld: ZIEL, hilfeFeld: HILFE, heftUrl: HEFT,
    get speicherOk() { return speicherOk; },
    wort(id) { return S.woerter[id] || { box: 0, faellig: null, richtig: 0, falsch: 0 }; },
    tinte(id) { const b = L.wort(id).box; return b >= 3 ? 'fest' : b >= 1 ? 'geuebt' : 'neu'; },
    istFaellig(id) { const w = S.woerter[id]; return !!w && w.box > 0 && w.faellig <= heute(); },
    faellige(ids) { return ids.filter(L.istFaellig); },
    naechsteFaelligkeit(ids) { const f = ids.map(id => S.woerter[id]).filter(w => w && w.box > 0).map(w => w.faellig).sort(); return f[0] || null; },
    antwort(id, ok) {
      const w = S.woerter[id] || (S.woerter[id] = { box: 0, faellig: null, richtig: 0, falsch: 0 });
      if (ok) {
        if (w.box === 0 || !w.faellig || w.faellig <= heute()) { w.box = Math.min(5, w.box + 1); w.faellig = plusTage(heute(), INTERVALL[w.box]); }
        w.richtig++;
      } else { if (w.box > 0) { w.box = 1; w.faellig = heute(); } w.falsch++; }
      w.zuletzt = heute(); sichern();
    },
    // Kapiteltest (Nachtrag 08.12.2026): Wörter falscher Aufgaben zurück in Box 0 (Tinte «neu»). Nur Wörter mit Eintrag im
    // Lernstand; ohne Eintrag ist ein Wort ohnehin «neu». Rückgabe: Anzahl geänderter Wörter.
    zurueckInsHeft(ids) {
      let n = 0;
      for (const id of ids) { const w = S.woerter[id]; if (!w) continue; w.box = 0; w.faellig = null; w.falsch++; w.zuletzt = heute(); n++; }
      if (n) sichern();
      return n;
    },
    folge(id) { return S.folgen[id] ||{ gesehen: false, quiz: {}, stempel: null }; },   // nur lesen: legt nichts an
    folgeSetzen(id, f) { S.folgen[id] = f; L.stempelPruefen(id); sichern(); },
    stempelPruefen(id) {                                 // Stempel: Folge gesehen + jede Quizfrage beantwortet
      const f = S.folgen[id], fo = DATEN.folgen.find(x => x.id === id);
      if (f && !f.stempel && f.gesehen && fo && fo.quiz.every(q => f.quiz[q.id])) f.stempel = heute();
    },
    quizAntwort(folgeId, qid, ok) {
      const f = S.folgen[folgeId] || (S.folgen[folgeId] = { gesehen: false, quiz: {}, stempel: null }), q = f.quiz[qid] || (f.quiz[qid] = { versuche: 0, richtig: false });
      q.versuche++; q.richtig = ok; if (ok && !q.erstRichtig) q.erstRichtig = q.versuche === 1;
      const key = folgeId + ':' + qid; S.quizFehler = S.quizFehler.filter(k => k !== key); if (!ok) S.quizFehler.push(key);
      L.stempelPruefen(folgeId); sichern();
    },
    quizFehler(folgeId) { return S.quizFehler.filter(k => k.startsWith(folgeId + ':')).map(k => k.split(':')[1]); },
    // Aussprache: gespeichert wird nur die eigene Einschätzung mit Datum, nie eine Aufnahme.
    aussprache(id) { return S.aussprache[id] || null; },
    ausspracheMerken(id, urteil) {
      S.aussprache[id] = { urteil, datum: heute() };
      if (urteil === 'ueben' && S.woerter[id] && S.woerter[id].box > 0) S.woerter[id].faellig = heute();   // heute im Heft zur Wiederholung
      sichern();
    },
    ausspracheUeben() { return Object.keys(S.aussprache).filter(id => S.aussprache[id].urteil === 'ueben'); },
    // My notebook (englische Welt): Wörter stehen dort erst, wenn man sie auf der Folgenseite mit «Add to notebook» holt
    inNotiz(id) { return !!S.notiz[id]; },
    notizHinzu(ids) { let n = 0; for (const id of ids) if (DATEN.woerter[id] && !S.notiz[id]) { S.notiz[id] = heute(); n++; } if (n) sichern(); return n; },
    notizWoerter(serie) { return L.kursWoerter(serie).filter(id => S.notiz[id]); },
    einheit() { const w = woche(); S.ziel.einheiten[w] = (S.ziel.einheiten[w] || 0) + 1; sichern(); },
    ziel() { const w = woche(); return { proWoche: S.ziel.proWoche, diese: S.ziel.einheiten[w] || 0, pause: S.ziel.pausen.includes(w) }; },
    zielSetzen(n) { S.ziel.proWoche = n; sichern(); },
    pauseUmschalten() { const w = woche(); S.ziel.pausen = S.ziel.pausen.includes(w) ? S.ziel.pausen.filter(x => x !== w) : [...S.ziel.pausen, w]; sichern(); },
    exportieren() {
      const name = EN ? `lexivoya-notebook-${heute()}.json` : `lexivoya-lernstand-${heute()}.json`;
      const inhalt = JSON.stringify({ app: 'lexivoya', welt: WELT, exportiert: new Date().toISOString(), lernstand: S }, null, 1);
      const blob = new Blob([inhalt], { type: 'application/json' });
      // Installierte App (iOS): ein Datei-Download hat dort keinen sicheren Rückweg → Teilen-Menü („In Dateien sichern“)
      if (APP && typeof File === 'function' && navigator.canShare) {
        const datei = new File([inhalt], name, { type: 'application/json' });
        if (navigator.canShare({ files: [datei] })) return navigator.share({ files: [datei], title: EN ? 'Lexivoya notebook' : 'Lexivoya-Lernstand' }).then(() => 'geteilt', e => (e && e.name === 'AbortError' ? 'abgebrochen' : Promise.reject(e)));
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      return Promise.resolve('geladen');
    },
    importieren(datei) {
      return datei.text().then(t => {
        const d = JSON.parse(t), neu = d && d.app === 'lexivoya' ? d.lernstand : null;
        if (!neu || typeof neu.woerter !== 'object') throw new Error(EN ? 'This is not a Lexivoya notebook file.' : 'Das ist keine Lexivoya-Lernstand-Datei.');
        // Welten mischen nie: alte Dateien (ohne «welt») stammen aus der deutschen Welt
        if ((d.welt || 'de') !== WELT) throw new Error(EN ? 'This file comes from «Mein Heft» on the German side of Lexivoya. Load it there.'
          : 'Diese Datei stammt aus «My notebook» der englischen Seite. Lade sie dort.');
        S = Object.assign(leer(), neu); sichern();
      });
    },
    loeschen() { S = leer(); sichern(); },
    hatDaten() { return Object.keys(S.woerter).length > 0 || Object.keys(S.folgen).length > 0 || Object.keys(S.notiz || {}).length > 0; },

    // ---------------------------------------------------------------- Kurse, Kurs-Kontext, Weiterlernen
    app: APP,
    erschienen, fenster, terminText,                     // Folgen nach Sendetermin, Termin in Ortszeit (siehe oben)
    kurs(serie) { return KURSE.find(k => k.serie === serie); },
    folgeKontext(id) { const f = FOLGE(id), k = L.kurs(f.kurs); return `${k.sprache} · ${k.niveau} · ${EN ? 'Episode' : 'Folge'} ${f.nr}`; },
    folgeLabel(id) { return `${L.folgeKontext(id)} — ${FOLGE(id).titel}`; },
    // Stufe und Kapitel einer Folge (Auftrag 2026-12-15-09): {stufe, nr, von, titel, id} oder null (Kurs ohne Stufen)
    kapitelVon(id) {
      for (const k of KURSE) for (const s of k.stufen || []) for (const kap of s.kapitel)
        if (kap.folgen.includes(id)) return { stufe: s.stufe, nr: kap.nr, von: s.kapitel.reduce((n, x) => n + (x.geplant || 8), 0) >= (s.geplant || 0) ? s.kapitel.length : null,   // null: Kapitelliste noch unvollständig
           titel: kap.titel, id: kap.id };
      return null;
    },
    kursWoerter(serie) { return L.kurs(serie).folgen.flatMap(id => FOLGE(id).woerter); },
    aktivitaet(folgeId, abschnitt) {                     // zuletzt bearbeitete Stelle: Kurs, Folge, Abschnitt (Anker)
      const f = FOLGE(folgeId); if (!f) return;
      S.kurse[f.kurs] = { zuletzt: new Date().toISOString(), folge: folgeId, abschnitt: abschnitt || null }; sichern();
    },
    videoZeit(folgeId) { return S.video[folgeId] || 0; },
    videoMerken(folgeId, t) { S.video[folgeId] = Math.floor(t); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { speicherOk = false; } },
    kursStand(serie) {
      const k = L.kurs(serie), ids = k.folgen, z = S.kurse[serie];
      const geschafft = ids.filter(id => L.folge(id).stempel).length, geplant = k.folgen_geplant || ids.length;
      const aktiv = !!z || ids.some(id => S.folgen[id]) || L.kursWoerter(serie).some(id => S.woerter[id]);
      return { geschafft, geplant, aktiv, fertig: geschafft >= geplant, offen: ids.find(id => !L.folge(id).stempel) || null, zuletzt: (z && z.zuletzt) || '' };
    },
    kursZiel(serie) {                                    // {wort, ziel, href, titel} für einen Kurs
      const k = L.kurs(serie), st = L.kursStand(serie), z = S.kurse[serie];
      // Vor dem ersten Termin: noch keine Lektion → zur Kurs-Karte mit den Ankündigungen (keine Lektion verlinken)
      if (!k.folgen.length) return { wort: EN ? 'Start' : 'Loslegen', ziel: k.sprache, href: EN ? '/en/schnack/' : `/kurse/#${serie}`, titel: `${k.sprache} · ${k.niveau} · ${k.name}`, keine: true };
      const W = EN ? { los: 'Start', weiter: 'Continue', wdh: 'Review', folge: 'Episode', kap: 'Chapter', von: 'of', woerter: 'review words' }
        : { los: 'Loslegen', weiter: 'Weiter', wdh: 'Wiederholen', folge: 'Folge', kap: 'Kapitel', von: 'von', woerter: 'Wörter wiederholen' };
      // Weiterlernen geht der Reihe nach über Kapitel- und Stufengrenzen (Reihenfolge der Folgen = Reihenfolge der Kapitel, Stufen-Wache)
      const kapText = id => { const c = L.kapitelVon(id); return c ? ` (${c.stufe} · ${W.kap} ${c.nr}${c.von ? ` ${W.von} ${c.von}` : ''}: ${c.titel})` : ''; };
      // \u00a0 = geschütztes Leerzeichen: «Folge N» bricht nie zwischen Wort und Zahl um (Befund 18.12.2026, Menü-Wache)
      const zu = (wort, id, anker) => ({ wort, ziel: `${k.sprache} · ${W.folge}\u00a0${FOLGE(id).nr}`, href: FOLGE(id).url + (anker ? '#' + anker : ''), titel: L.folgeLabel(id) + kapText(id), folge: id });
      if (!st.aktiv) return zu(W.los, k.folgen[0]);
      if (st.offen) return zu(W.weiter, st.offen, z && z.folge === st.offen ? z.abschnitt : null);
      if (L.faellige(L.kursWoerter(serie)).length) return { wort: W.wdh, ziel: k.sprache, href: EN ? '/en/notebook/#review' : '/heft/#wiederholen', titel: `${k.sprache} · ${k.niveau}: ${W.woerter}` };
      return zu(W.weiter, (z && FOLGE(z.folge) && z.folge) || k.folgen[k.folgen.length - 1], z && z.abschnitt);
    },
    weiterlernen() {                                     // zuletzt genutzter, nicht abgeschlossener Kurs; sonst der erste neue
      const st = KURSE.map(k => ({ k, s: L.kursStand(k.serie) })).sort((a, b) => !a.k.folgen.length - !b.k.folgen.length);   // Kurse mit erschienener Folge zuerst
      const aktiv = st.filter(x => x.s.aktiv && !x.s.fertig).sort((a, b) => b.s.zuletzt.localeCompare(a.s.zuletzt));
      const wahl = (aktiv[0] || st.find(x => !x.s.aktiv) || st.filter(x => x.s.aktiv).sort((a, b) => b.s.zuletzt.localeCompare(a.s.zuletzt))[0] || st[0]).k;
      return Object.assign({ kurs: wahl.serie }, L.kursZiel(wahl.serie));
    }
  };
  window.Lernstand = L;

  // ---------------------------------------------------------------- Hell/Dunkel (nur eine Anzeige-Vorliebe im Browser)
  function thema(t) {
    if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
    // Statusleiste/Fensterfarbe folgt dem gewählten Thema (sonst dem System, über media in den theme-color-Tags)
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
      if (m.hasAttribute('data-fest')) return;           // NOIR-Seiten: immer dunkel, unabhängig vom Thema (Auftrag 2026-12-03)
      if (!m.dataset.media) m.dataset.media = m.getAttribute('media') || '';
      if (t) { m.setAttribute('media', 'all'); m.setAttribute('content', t === 'dark' ? '#211b10' : '#f4ecda'); }
      else { m.setAttribute('media', m.dataset.media); m.setAttribute('content', /dark/.test(m.dataset.media) ? '#211b10' : '#f4ecda'); }
    });
  }
  try { thema(localStorage.getItem(THEMA)); } catch (e) {}
  // ---------------------------------------------------------------- Menü „Weiterlernen“ und Weiter-Knöpfe je Kurs
  function weiterZeigen() {
    if (!document.querySelector('a[data-weiter], a[data-weiter-kurs]') || !KURSE.length) return;   // NOIR, Welt ohne Lernkurs: kein Weiterlernen-Knopf
    const w = L.weiterlernen();
    document.querySelectorAll('a[data-weiter]').forEach(a => {
      a.href = w.href; a.title = w.titel; if (EN) a.hidden = !!w.keine;   // EN: «Continue» erst, wenn eine Episode erschienen ist
      a.querySelector('small').textContent = w.wort + ':'; a.querySelector('span').textContent = w.ziel;
      const hier = location.pathname === w.href.split('#')[0];
      if (hier) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.querySelectorAll('a[data-weiter-kurs]').forEach(a => {
      const z = L.kursZiel(a.dataset.weiterKurs); a.href = z.href; a.title = z.titel; a.textContent = `${z.wort}: ${z.ziel}`; a.hidden = !!z.keine;
    });
  }
  document.addEventListener('lernstand', () => { if (document.readyState !== 'loading') weiterZeigen(); });
  document.addEventListener('folgen', weiterZeigen);

  // ---------------------------------------------------------------- Installierte App: eigener Speicher (einmaliger Hinweis)
  const APP_HINWEIS = 'lexivoya.app-hinweis';
  function appHinweis() {
    let gesehen = false; try { gesehen = localStorage.getItem(APP_HINWEIS) === '1'; } catch (e) {}
    if (!APP || gesehen || L.hatDaten() || document.getElementById('app-hinweis') || (EN && !KURSE.length)) return;   // beide Welten; EN erst mit Lernkurs
    const box = document.createElement('aside'); box.id = 'app-hinweis'; box.className = 'karte app-hinweis wrap-innen'; box.setAttribute('role', 'note');
    box.innerHTML = EN ? `<h2>Welcome to the Lexivoya app</h2>
      <p>The app on your home screen has its <b>own storage</b>, separate from Safari. If you have already been learning in Safari, you can’t see your notebook here yet. This is how you bring it along:</p>
      <ol><li>Open <b>lexivoya.com/en/</b> in Safari, tap “My notebook” and there, under “Save your progress”, tap <b>“Save as a file”</b>. The file goes to the Files app (Downloads folder).</li>
        <li>Come back to this app, tap “My notebook” → <b>“Load a file”</b> and choose the file.</li></ol>
      <p class="hinweis">From then on it is best to keep learning only here: the app and Safari do not sync by themselves. New to Lexivoya? Then simply tap “Got it”.</p>
      <div class="zeile-knoepfe"><a class="btn btn-primary btn-klein" href="/en/notebook/#save">Go to “Load a file”</a><button class="btn btn-ghost btn-klein" type="button">Got it</button></div>`
      : `<h2>Willkommen in der Lexivoya-App</h2>
      <p>Die App auf deinem Home-Bildschirm hat ihren <b>eigenen Speicher</b> — getrennt von Safari. Wenn du vorher schon in Safari gelernt hast, ist dein Stand hier deshalb noch nicht zu sehen. So nimmst du ihn mit:</p>
      <ol><li>Öffne <b>lexivoya.com</b> in Safari, tippe auf „Mein Heft“ und dort unter „Lernstand sichern“ auf <b>„Als Datei sichern“</b>. Die Datei landet in der App „Dateien“ (Ordner Downloads).</li>
        <li>Komm zurück in diese App, tippe auf „Mein Heft“ → <b>„Datei laden“</b> und wähle die Datei.</li></ol>
      <p class="hinweis">Danach lernst du am besten nur noch hier weiter: App und Safari gleichen sich nicht von selbst ab. Neu bei Lexivoya? Dann einfach auf „Verstanden“ tippen.</p>
      <div class="zeile-knoepfe"><a class="btn btn-primary btn-klein" href="/heft/#sichern">Zu „Datei laden“</a><button class="btn btn-ghost btn-klein" type="button">Verstanden</button></div>`;
    const zu = () => { try { localStorage.setItem(APP_HINWEIS, '1'); } catch (e) {} box.remove(); };
    box.querySelector('button').addEventListener('click', zu);
    box.querySelector('a').addEventListener('click', () => { if (location.pathname === HEFT) zu(); });
    const main = document.querySelector('main'); main && main.prepend(box);
  }
  document.addEventListener('lernstand', () => { if (L.hatDaten()) { const b = document.getElementById('app-hinweis'); b && b.remove(); } });

  // ---------------------------------------------------------------- Als App installieren (Andreas Reinert 2026-11-26)
  // Knopf „Als App installieren“ (Fuß, /hilfe/) ist ein Link auf die Anleitung /hilfe/#app-installieren. Kann der Browser selbst
  // installieren (beforeinstallprompt: Chrome/Edge/Android), öffnet der Klick stattdessen dessen echten Dialog. Nie beim Laden:
  // Der Browser-eigene Hinweis wird unterdrückt (preventDefault), gefragt wird nur nach einem echten Klick. In der installierten
  // App ist der Knopf ausgeblendet (APP, CSS display-mode). data-installieren="direkt" = nur sichtbar, wenn der Dialog möglich ist.
  let installDialog = null, installiert = false;
  const installZeigen = () => document.querySelectorAll('[data-installieren]').forEach(a => {
    a.hidden = APP || installiert || (a.dataset.installieren === 'direkt' && !installDialog);
  });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installDialog = e; installZeigen(); });
  addEventListener('appinstalled', () => { installDialog = null; installiert = true; installZeigen(); });
  document.addEventListener('click', e => {
    const a = e.target && e.target.closest && e.target.closest('a[data-installieren]');
    if (!a || !installDialog || !e.isTrusted) return;    // ohne Dialog: der Link führt zur Anleitung
    e.preventDefault();
    const d = installDialog; installDialog = null;      // ein Dialog-Ereignis gilt nur einmal
    Promise.resolve(d.prompt()).then(() => d.userChoice).then(w => { if (w && w.outcome === 'accepted') installiert = true; })
      .catch(() => {}).then(installZeigen);
  });
  document.addEventListener('DOMContentLoaded', installZeigen);
  L.installierbar = () => !!installDialog;              // für Tests (werkzeuge/hilfetest.mjs)

  document.addEventListener('DOMContentLoaded', () => {
    weiterZeigen(); appHinweis();
    document.querySelectorAll('.thema').forEach(b => b.addEventListener('click', () => {
      const dunkel = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      const neu = dunkel ? 'light' : 'dark'; thema(neu); try { localStorage.setItem(THEMA, neu); } catch (e) {}
    }));
  });

  // ---------------------------------------------------------------- Audio + Ton-Wache
  // Regel (Andreas Reinert 2026-11-24): Die Website spielt NIE Ton ohne ausdrückliche Nutzer-Aktion. Jede Wiedergabe braucht
  // einen echten Klick/Tipp/Tastendruck unmittelbar davor (≤ TON_FENSTER ms); kein Autoplay, keine Schleife, kein erneutes
  // Abspielen nach Pause oder beim Zurückkehren in den Tab. Läuft der Tab in den Hintergrund, verstummt alles.
  const TON_FENSTER = 8000;                            // Puffer für Laden/Dekodieren eines kurzen Tonbeispiels nach dem Klick
  let letzteAktion = -Infinity;
  for (const t of ['pointerdown', 'touchstart', 'keydown', 'click'])
    addEventListener(t, e => { if (e.isTrusted) letzteAktion = performance.now(); }, true);
  L.tonErlaubt = () => document.visibilityState === 'visible' && performance.now() - letzteAktion <= TON_FENSTER;
  const stille = [];                                   // Verstummen-Funktionen aller Tonquellen (auch aussprache.js)
  L.beiStille = f => stille.push(f);
  const verstummen = () => stille.forEach(f => { try { f(); } catch (e) {} });
  document.addEventListener('visibilitychange', () => { if (document.hidden) verstummen(); });
  addEventListener('pagehide', verstummen);
  // Eine-Tonquelle-Regel (iPhone-Test Andreas Reinert 2026-11-24: das laufende Video spielte in eine Aufnahme hinein):
  // Auf einer Seite spielt bzw. nimmt immer nur EINE Quelle. Jede Quelle meldet sich mit einer Stopp-Funktion an
  // (Video, Wort-Audio, Übungs-Wiedergabe, Aufnahme, Spracherkennung). Wer startet, ruft L.exklusiv(name): alle anderen
  // stoppen bzw. pausieren. Nichts setzt sich danach von selbst fort. Das Promise löst sich, wenn alle still sind (das
  // Video pausiert asynchron) — die Aufnahme fragt das Mikrofon erst danach an.
  const quellen = new Map();
  L.tonquelle = (name, stopp) => { quellen.set(name, stopp); };
  L.exklusiv = name => Promise.all([...quellen].filter(([n]) => n !== name)
    .map(([, stopp]) => { try { return Promise.resolve(stopp()).catch(() => {}); } catch (e) { return Promise.resolve(); } }));
  let laufend = null;
  const wortStopp = () => { if (laufend) { laufend.a.pause(); laufend.k && laufend.k.classList.remove('spielt'); laufend = null; } };
  L.beiStille(wortStopp); L.tonquelle('wort', wortStopp);
  L.abspielen = function (src, knopf) {
    if (!L.tonErlaubt()) return Promise.resolve(false);  // ohne Klick davor: still (Ton-Wache)
    L.exklusiv('wort');                                  // Eine-Tonquelle-Regel: Video pausiert, Übung/Aufnahme stoppt
    if (laufend) { laufend.a.pause(); laufend.k && laufend.k.classList.remove('spielt'); }
    const a = new Audio(src); laufend = { a, k: knopf };
    knopf && knopf.classList.add('spielt');
    a.addEventListener('ended', () => knopf && knopf.classList.remove('spielt'));
    return a.play().catch(() => knopf && knopf.classList.remove('spielt'));
  };

  // ---------------------------------------------------------------- Antwort vergleichen
  // ss = ß (Entscheid Andreas Reinert 2026-12-04): deutsche und Schweizer Tastatur sind gleichwertig.
  const norm = s => s.toLowerCase().replace(/[ßẞ]/g, 'ss').replace(/[’‘`´]/g, "'").replace(/[.,!?…;:"„“”«»]/g, ' ').replace(/\s+/g, ' ').trim();
  function abstand(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  L.vergleich = function (eingabe, soll) {
    const a = norm(eingabe), b = norm(soll);
    if (!a) return 'leer';
    if (a === b) return 'richtig';
    return b.length >= 4 && abstand(a, b) <= 1 ? 'fast' : 'falsch';
  };

  // ---------------------------------------------------------------- Schreibtest: hören → tippen → Auswertung
  // ids: Wörter der Runde. opt.wertet: false = freies Üben (zählt nicht für die Wiederholung). Falsche kommen am Ende noch einmal.
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  L.schreibtest = function (box, ids, opt = {}) {
    const W = DATEN.woerter, wertet = opt.wertet !== false;
    const T = EN ? { wort: 'Word', offen: 'left', auftrag: 'Listen and write in German what you hear.', hoeren: 'Listen', antwort: 'Your answer', was: 'What do you hear?',
        pruefen: 'Check', weiss: "I don't know", leer: 'Write what you hear, or tap «I don\'t know».', richtig: 'Correct!', fast: 'Almost!', soSchreibt: 'This is how you write it:',
        keinProblem: 'No problem.', noch: 'Not yet.', richtigIst: 'The answer is:', weiter: 'Next', fertigK: 'Done', geschafft: 'Done.',
        von: (a, b) => `${a} of ${b} answers correct`, zweit: n => `; you practised ${n} word${n > 1 ? 's' : ''} a second time`,
        spaeter: 'Words you got right come back for review in a few days; then their ink in your notebook gets darker.', zu: 'Go to «My notebook»' }
      : { wort: 'Wort', offen: 'offen', auftrag: 'Hör zu und schreib auf Englisch, was du hörst.', hoeren: 'Anhören', antwort: 'Deine Antwort', was: 'Was hörst du?',
        pruefen: 'Prüfen', weiss: 'Weiß ich nicht', leer: 'Schreib, was du hörst — oder tippe auf „Weiß ich nicht".', richtig: 'Richtig!', fast: 'Fast!', soSchreibt: 'So schreibt man es:',
        keinProblem: 'Kein Problem.', noch: 'Noch nicht.', richtigIst: 'Richtig ist:', weiter: 'Weiter', fertigK: 'Fertig', geschafft: 'Geschafft.',
        von: (a, b) => `${a} von ${b} Antworten richtig`, zweit: n => `; ${n} Wort${n > 1 ? 'e' : ''} hast du ein zweites Mal geübt`,
        spaeter: 'Wörter, die du richtig hattest, kommen in ein paar Tagen zur Wiederholung — dann wird die Tinte im Heft kräftiger.', zu: 'Zu „Mein Heft“' };
    let reihe = ids.slice().sort(() => Math.random() - .5), nochmal = new Set(), ok = 0, gesamt = ids.length, pos = 0;
    function frage() {
      if (!reihe.length) return ende();
      const id = reihe[0], w = W[id]; pos++;
      box.innerHTML = `<p class="zaehler">${T.wort} ${Math.min(pos, gesamt + nochmal.size)} · ${reihe.length} ${T.offen}</p>
        <p>${T.auftrag}</p>
        <div class="reihe"><button class="hoeren" type="button" aria-label="${T.hoeren}"></button>
          <label class="sr-only" for="st-eingabe">${T.antwort}</label>
          <input id="st-eingabe" autocomplete="off" autocapitalize="off" spellcheck="false" lang="${ZIEL}" placeholder="${T.was}"></div>
        <div class="zeile-knoepfe"><button class="btn btn-primary btn-klein" type="button" data-a="pruefen">${T.pruefen}</button>
          <button class="btn btn-ghost btn-klein" type="button" data-a="weissnicht">${T.weiss}</button></div>
        <div class="rueckmeldung" aria-live="polite"></div>`;
      const hb = box.querySelector('.hoeren'), inp = box.querySelector('input'), rm = box.querySelector('.rueckmeldung');
      hb.addEventListener('click', () => L.abspielen(w.audio, hb));
      L.abspielen(w.audio, hb);
      const pruefen = weiss => {
        // Muster mit Lücke («Das kostet … Euro»): richtig ist auch der Satz, den der Clip sagt («Das kostet zehn Euro»)
        const e = weiss ? ['falsch'] : [w[ZIEL], w.gesprochen].filter(Boolean).map(s => L.vergleich(inp.value, s)), v = ['leer', 'richtig', 'fast'].find(x => e.includes(x)) || 'falsch';
        if (v === 'leer') { rm.innerHTML = T.leer; inp.focus(); return; }
        const richtig = v !== 'falsch';
        if (wertet) L.antwort(id, richtig);
        if (richtig) ok++; else if (!nochmal.has(id)) { nochmal.add(id); reihe.push(id); }
        reihe.shift();
        rm.innerHTML = (v === 'richtig' ? `<span class="gut">${T.richtig}</span>` :
          v === 'fast' ? `<span class="gut">${T.fast}</span> ${T.soSchreibt}` : `<span class="schlecht">${weiss ? T.keinProblem : T.noch}</span> ${T.richtigIst}`) +
          `<p class="loesung" lang="${ZIEL}">${esc(w.gesprochen || w[ZIEL])}</p><p class="muted">= ${esc(w[HILFE])}</p>`;
        box.querySelector('.zeile-knoepfe').innerHTML = `<button class="btn btn-primary btn-klein" type="button">${reihe.length ? T.weiter : T.fertigK}</button>`;
        const wb = box.querySelector('.zeile-knoepfe button'); wb.addEventListener('click', frage); wb.focus();
        inp.disabled = true;
      };
      box.querySelector('[data-a="pruefen"]').addEventListener('click', () => pruefen(false));
      box.querySelector('[data-a="weissnicht"]').addEventListener('click', () => pruefen(true));
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); pruefen(false); } });
      inp.focus({ preventScroll: true });
    }
    function ende() {
      if (wertet) L.einheit();
      box.innerHTML = `<p class="loesung">${T.geschafft}</p><p>${T.von(ok, gesamt + nochmal.size)}${nochmal.size ? T.zweit(nochmal.size) : ''}.</p>
        ${wertet ? `<p class="muted">${T.spaeter}</p>` : ''}
        <div class="zeile-knoepfe"><a class="btn btn-ghost btn-klein" href="${HEFT}">${T.zu}</a></div>`;
      opt.fertig && opt.fertig();
    }
    frage();
  };
})();
