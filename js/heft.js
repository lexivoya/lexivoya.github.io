/* Lexivoya · Mein Heft / My notebook: Wörter mit Tintenstärke, Wiederholung, Aussprache, Kompetenzen, Stempel, Wochenziel, Lernstand sichern.
   Menü-Konzept v2 (2026-11-24): Wörter, Kompetenzen und Stempel stehen je Kurs („Englisch · A1“), Verweise tragen Kurs + Niveau + Folge.
   Beide Welten (Auftrag 2026-12-18-04, vorher eigenes notebook.js): dieselbe Mechanik und Reihenfolge, Texte in T, je Welt ein eigener
   Lernstand (lernstand.js). Einziger Unterschied: Im deutschen Heft stehen alle Wörter der erschienenen Folgen von selbst, im Notebook
   die Wörter, die man auf der Episodenseite holt (L.notizHinzu). Ton nur über L.abspielen im Klick-Handler bzw. im Schreibtest. */
(function () {
  'use strict';
  const L = window.Lernstand, D = L.daten, $ = s => document.querySelector(s), EN = L.welt === 'en', Z = L.zielFeld, H = L.hilfeFeld;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ANKER = EN ? { aussprache: 'pronunciation', schreiben: 'writing', woerter: 'words' } : { aussprache: 'aussprache', schreiben: 'ueben', woerter: 'woerter' };
  const T = EN ? {
    ort: 'en-GB', zahlen: n => `${n.fest} fixed · ${n.geuebt} practised · ${n.neu} still new`,
    faellig: n => `<b>${n} word${n > 1 ? 's' : ''}</b> ${n > 1 ? 'are' : 'is'} due for review today.`, start: 'Start review',
    naechste: d => `Nothing is due today. Your next review is on <b>${d}</b>.`, trotzdem: 'Practise anyway',
    nichts: 'Nothing to review yet. Add the words of an episode to your notebook first.',
    neu: n => `<b>${n} new word${n > 1 ? 's' : ''}</b> ${n > 1 ? 'are' : 'is'} waiting: listen, write it in German, and the notebook plans your reviews.`, neuKnopf: 'Practise new words',
    frei: '«Practise anyway» is free training: it does not count for your reviews, and the ink stays as it is.',
    keineAs: 'No words marked for pronunciation practice. In the pronunciation practice of an episode, tap «Practise again» on a word that does not sound right yet: it waits here until you tick it off with «Sounded good».',
    hoeren: '▶ Listen', hoerenAn: 'Listen to the model: ', aufnehmen: 'Record and compare', gut: 'Sounded good',
    asHinweis: 'Listen to the model and say the word out loud. «Record and compare» opens the exercise on the episode page. The words stay here until you tick them off.',
    folge: 'Episode', geschafft: 'completed', am: d => ` — completed on ${d}`,
    zielLeer: 'Choose how many learning units you want to do per week. One unit is an episode, a quiz, a writing practice or a review.',
    pause: 'This week is a break. Your goal simply waits for next week, nothing is lost.', erreicht: n => `Weekly goal reached: ${n} units. Everything beyond that is a bonus.`,
    diese: (a, b) => `This week: ${a} of ${b} units.`, pauseEnde: 'End the break', pausieren: 'Take a break this week',
    alle: n => `You wrote ${n > 1 ? `all ${n} words for this` : 'the word for this'} correctly on at least three different days.`, kOffen: (a, b, w) => `${a} of ${b} words fixed · still open: ${w}`,
    geteilt: 'Saved: the file is now wherever you put it in the share menu.', abbruch: 'Not saved (cancelled).', laedt: 'The file is downloading (lexivoya-notebook-….json).', sichernFehler: 'Saving did not work. Please try again.',
    ersetzen: 'The notebook in this browser will be replaced by the file. Continue?', geladen: 'Notebook loaded.', unlesbar: 'The file could not be read.',
    loeschen: 'Delete your whole notebook in this browser? This cannot be undone (unless you saved a file).', geloescht: 'Notebook deleted.'
  } : {
    ort: 'de-DE', zahlen: n => `${n.fest} gefestigt · ${n.geuebt} geübt · ${n.neu} noch neu`,
    faellig: n => `<b>${n} Wort${n > 1 ? 'e' : ''}</b> ${n > 1 ? 'sind' : 'ist'} heute zur Wiederholung dran.`, start: 'Wiederholung starten',
    naechste: d => `Heute ist nichts fällig. Die nächste Wiederholung ist am <b>${d}</b> dran.`, trotzdem: 'Trotzdem üben',
    nichts: 'Noch nichts zu wiederholen. Mach zuerst den Schreibtest auf der Lektionsseite — dann plant das Heft deine Wiederholungen.', neuKnopf: 'Neue Wörter üben',
    frei: '„Trotzdem üben" ist freies Training: Es zählt nicht für die Wiederholung, die Tinte bleibt, wie sie ist.',
    keineAs: 'Kein Wort zum Sprechen vorgemerkt. Tippe in der Aussprache-Übung einer Lektion auf „Noch mal üben“, wenn ein Wort noch nicht gut klingt: Es wartet dann hier, bis du es mit „Klang gut“ abhakst.',
    hoeren: '▶ Anhören', hoerenAn: 'Vorbild anhören: ', aufnehmen: 'Aufnehmen und vergleichen', gut: 'Klang gut',
    asHinweis: 'Hör das Vorbild und sprich das Wort laut. „Aufnehmen und vergleichen“ öffnet die Übung auf der Lektionsseite. Die Wörter bleiben hier, bis du sie abhakst.',
    folge: 'Folge', geschafft: 'geschafft', am: d => ` — geschafft am ${d}`,
    zielLeer: 'Wähle, wie viele Lerneinheiten du dir pro Woche vornimmst. Eine Einheit ist eine Folge, ein Quiz, ein Schreibtest oder eine Wiederholung.',
    pause: 'Diese Woche ist Pause. Dein Ziel wartet einfach auf nächste Woche — es geht nichts verloren.', erreicht: n => `Wochenziel erreicht: ${n} Einheiten. Alles darüber ist Zugabe.`,
    diese: (a, b) => `Diese Woche: ${a} von ${b} Einheiten.`, pauseEnde: 'Pause beenden', pausieren: 'Diese Woche pausieren',
    alle: n => `Alle ${n} Wörter dazu hast du an mindestens drei verschiedenen Tagen richtig geschrieben.`, kOffen: (a, b, w) => `${a} von ${b} Wörtern gefestigt · noch offen: ${w}`,
    geteilt: 'Gesichert — die Datei liegt jetzt dort, wo du sie im Teilen-Menü abgelegt hast.', abbruch: 'Nicht gesichert (abgebrochen).', laedt: 'Die Datei wird heruntergeladen (lexivoya-lernstand-…json).', sichernFehler: 'Sichern hat nicht geklappt. Versuch es noch einmal.',
    ersetzen: 'Der Lernstand in diesem Browser wird durch die Datei ersetzt. Fortfahren?', geladen: 'Lernstand geladen.', unlesbar: 'Die Datei konnte nicht gelesen werden.',
    loeschen: 'Deinen ganzen Lernstand in diesem Browser löschen? Das lässt sich nicht rückgängig machen (außer mit einer gesicherten Datei).', geloescht: 'Lernstand gelöscht.'
  };
  // nur Wörter erschienener Folgen (Folgen nach Sendetermin, lernstand.js); neu berechnet, wenn ein Termin erreicht ist
  const woerterVon = serie => (EN ? L.notizWoerter(serie) : L.kursWoerter(serie));
  const meine = () => D.kurse.flatMap(k => woerterVon(k.serie));
  const kursKopf = k => `<h3 class="kurs-titel">${esc(k.sprache)} · ${esc(k.niveau)} <small>${esc(k.name)}${k.staffel ? ' · ' + esc(k.staffel) : ''}</small></h3>`;
  const datum = s => new Date(s + 'T12:00:00').toLocaleDateString(T.ort, { weekday: 'long', day: 'numeric', month: 'long' });

  function heft() {
    const n = { neu: 0, geuebt: 0, fest: 0 };
    if (EN && !meine().length) {                         // Notebook noch leer: Weg zum Word sheet der neuesten Episode
      const ids = D.kurse.flatMap(k => k.folgen), f = D.folgen.find(x => x.id === ids[ids.length - 1]);
      $('#heft').innerHTML = `<div class="karte notiz-leer"><p><b>Your notebook is still empty.</b> Open an episode and tap «Add to notebook» under the word sheet: its words then appear here, ready to practise.</p>
        ${f ? `<div class="zeile-knoepfe"><a class="btn btn-primary btn-klein" href="${f.url}#${ANKER.woerter}">Go to the word sheet: ${esc(L.folgeKontext(f.id))}</a></div>` : ''}</div>`;
      $('#heft-zahlen').textContent = ''; return;
    }
    $('#heft').innerHTML = D.kurse.filter(k => woerterVon(k.serie).length || !EN).map(k => kursKopf(k) + '<ul class="heft-liste">' + woerterVon(k.serie).map(id => { const t = L.tinte(id); n[t]++; const w = D.woerter[id];
      return `<li class="tinte-${t}" data-wort="${esc(id)}"><span class="w" lang="${Z}">${esc(w[Z])}</span><span class="d">${esc(w[H])}</span></li>`; }).join('') + '</ul>').join('');
    $('#heft-zahlen').textContent = T.zahlen(n);
  }

  function wiederholung() {
    const alle = meine(), faellig = L.faellige(alle), box = $('#wiederholung'), naechste = L.naechsteFaelligkeit(alle);
    if (faellig.length) {
      box.innerHTML = `<p>${T.faellig(faellig.length)}</p>
        <div class="zeile-knoepfe"><button class="btn btn-primary" type="button" data-a="wdh">${T.start}</button></div>`;
      box.querySelector('[data-a="wdh"]').addEventListener('click', () => L.schreibtest(box, faellig, { fertig: alles }));
      return;
    }
    // Neue Wörter: im Notebook direkt hier (nur selbst geholte Wörter), im Heft über den Schreibtest der nächsten Folge (Heft enthält alle Folgen)
    const neu = EN ? alle.filter(id => L.tinte(id) === 'neu') : [];
    const neuFolge = EN ? null : D.kurse.flatMap(k => k.folgen).map(id => D.folgen.find(f => f.id === id)).find(f => f.woerter.some(id => L.tinte(id) === 'neu'));
    box.innerHTML = `<p>${neu.length ? T.neu(neu.length) : naechste ? T.naechste(datum(naechste)) : T.nichts}</p>
      <div class="zeile-knoepfe">${neu.length ? `<button class="btn btn-primary btn-klein" type="button" data-a="neu">${T.neuKnopf}</button>` : ''}
      ${neuFolge ? `<a class="btn btn-primary btn-klein" href="${neuFolge.url}#${ANKER.schreiben}" title="${esc(L.folgeLabel(neuFolge.id))}">${T.neuKnopf}: ${esc(L.folgeKontext(neuFolge.id))}</a>` : ''}
      ${alle.length ? `<button class="btn btn-ghost btn-klein" type="button" data-a="frei">${T.trotzdem}</button>` : ''}</div>
      ${alle.length ? `<p class="hinweis">${T.frei}</p>` : ''}`;
    const nb = box.querySelector('[data-a="neu"]'), fb = box.querySelector('[data-a="frei"]');
    if (nb) nb.addEventListener('click', () => L.schreibtest(box, neu, { fertig: alles }));
    if (fb) fb.addEventListener('click', () => L.schreibtest(box, alle, { wertet: false, fertig: alles }));
  }

  function aussprache() {                               // „Noch mal üben“ aus der Aussprache-Übung (nur die Einschätzung, kein Audio)
    const liste = L.ausspracheUeben().filter(id => D.woerter[id]), el = $('#aussprache-merk');
    if (!liste.length) { el.innerHTML = `<p class="muted">${T.keineAs}</p>`; return; }
    el.innerHTML = `<ol class="ueben-liste">${liste.map(id => { const w = D.woerter[id], f = D.folgen.find(x => x.woerter.includes(id));
      return `<li data-ueben="${esc(id)}"><span class="ue-wort" lang="${Z}">${esc(w[Z])}</span> <span class="muted">${esc(w[H])}</span>
        <span class="ue-knoepfe"><button class="hoer-knopf" type="button" data-src="${esc(w.audio)}" aria-label="${T.hoerenAn}${esc(w[Z])}">${T.hoeren}</button>
        <a class="hoer-knopf" href="${f.url}?wort=${encodeURIComponent(id)}#${ANKER.aussprache}" title="${esc(L.folgeLabel(f.id))}">${T.aufnehmen}</a>
        <button class="ue-gut" type="button">${T.gut}</button></span></li>`; }).join('')}</ol>
      <p class="hinweis">${T.asHinweis}</p>`;
    el.querySelectorAll('[data-ueben]').forEach(li => {
      li.querySelector('button.hoer-knopf').addEventListener('click', e => L.abspielen(e.currentTarget.dataset.src, e.currentTarget));
      li.querySelector('.ue-gut').addEventListener('click', () => { L.ausspracheMerken(li.dataset.ueben, 'gut'); aussprache(); });
    });
  }

  function stempel() {
    $('#stempel').innerHTML = D.kurse.map(k => kursKopf(k) + '<div class="stempel-reihe">' +
      Array.from({ length: k.folgen_geplant || k.folgen.length }, (_, i) => {
        const id = k.folgen[i], s = id && L.folge(id).stempel, titel = id ? L.folgeLabel(id) : `${k.sprache} · ${k.niveau} · ${T.folge} ${i + 1}`;
        return s ? `<span class="stempel" title="${esc(titel)}${T.am(datum(s))}">${T.folge} ${i + 1}<small>${T.geschafft}</small></span>`
          : `<span class="stempel leer" title="${esc(titel)}">${T.folge} ${i + 1}</span>`;
      }).join('') + '</div>').join('');
  }

  function ziel() {
    const z = L.ziel(), box = $('[data-wochenziel]');
    box.querySelector('.ziel-wahl').innerHTML = [1, 2, 3, 4, 5, 6, 7].map(n => `<button type="button" aria-pressed="${z.proWoche === n}">${n}</button>`).join('');
    box.querySelectorAll('.ziel-wahl button').forEach((b, i) => b.addEventListener('click', () => { L.zielSetzen(i + 1); }));
    const stand = box.querySelector('.stand');
    if (!z.proWoche) stand.innerHTML = `<p class="muted">${T.zielLeer}</p>`;
    else if (z.pause) stand.innerHTML = `<p>${T.pause}</p>`;
    else stand.innerHTML = `<div class="punkte" aria-hidden="true">${Array.from({ length: z.proWoche }, (_, i) => `<i class="${i < z.diese ? 'voll' : ''}"></i>`).join('')}</div>
      <p>${z.diese >= z.proWoche ? T.erreicht(z.diese) : T.diese(z.diese, z.proWoche)}</p>`;
    box.querySelector('.pause').textContent = z.pause ? T.pauseEnde : T.pausieren;
    box.querySelector('.pause').hidden = !z.proWoche;
  }

  function kompetenzen() {
    $('#kompetenzen').innerHTML = D.kurse.map(kurs => kursKopf(kurs) + '<ul class="kompetenzen">' + D.kompetenzen.filter(k => k.kurs === kurs.serie && L.erschienen(k.folge)).map(k => {
      const fest = k.woerter.filter(id => L.tinte(id) === 'fest').length, alleFest = fest === k.woerter.length;
      const offen = k.woerter.filter(id => L.tinte(id) !== 'fest').map(id => D.woerter[id][Z]);
      return `<li class="${alleFest ? 'ja' : ''}">${esc(alleFest ? k.kannst : k.ziel)}
        <small>${alleFest ? T.alle(k.woerter.length) : T.kOffen(fest, k.woerter.length, `<span lang="${Z}">${esc(offen.join(', '))}</span>`)}</small></li>`;
    }).join('') + '</ul>').join('');
  }

  function alles() { heft(); aussprache(); kompetenzen(); stempel(); ziel(); }
  $('[data-wochenziel] .pause').addEventListener('click', () => L.pauseUmschalten());
  const meldung = t => { $('#import-meldung').textContent = t; };
  $('#export').addEventListener('click', () => {
    Promise.resolve(L.exportieren()).then(art => meldung(art === 'geteilt' ? T.geteilt : art === 'abgebrochen' ? T.abbruch : T.laedt), () => meldung(T.sichernFehler));
  });
  $('#import').addEventListener('change', e => {
    const d = e.target.files[0]; if (!d) return;
    if (L.hatDaten() && !window.confirm(T.ersetzen)) { e.target.value = ''; return; }
    L.importieren(d).then(() => { meldung(T.geladen); wiederholung(); alles(); }).catch(err => meldung(err.message || T.unlesbar));
    e.target.value = '';
  });
  $('#loeschen').addEventListener('click', () => {
    if (!window.confirm(T.loeschen)) return;
    L.loeschen(); meldung(T.geloescht); wiederholung(); alles();
  });
  document.addEventListener('lernstand', () => { ziel(); stempel(); });
  document.addEventListener('folgen', () => { wiederholung(); alles(); });
  if (!L.speicherOk) $('#speicher-hinweis').hidden = false;
  wiederholung(); alles();
})();
