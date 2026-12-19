/* Lexivoya · Downloads in der installierten App (PWA-Downloads, Befund Andreas Reinert 2026-12-02).
   Problem: In der App vom Home-Bildschirm (iOS, display-mode standalone) öffnete ein Tipp auf Anki/CSV ein Vollbild-Fenster
   ohne Zurück-Knopf, das PDF eine Ansicht mit Rückweg nur per Wisch vom Rand. Man musste die App schließen.
   Regel: Im App-Modus navigiert nie ein Link direkt auf eine Datei (.apkg, .csv, .pdf).
   - Anki und CSV: eigenes Download-Blatt in der App mit „Teilen / Sichern…“. Die Datei wird beim Öffnen des Blatts per fetch
     geladen (vorab, damit der Tipp auf den Knopf navigator.share noch mit Nutzer-Geste aufruft) und als Datei an das
     System-Teilen-Blatt übergeben (In Dateien sichern, AnkiMobile …). Nach Sichern oder Abbrechen ist man wieder in der App.
   - PDF: eigene Ansicht mit fester Kopfleiste „← Zurück“ und „Teilen / Drucken“, Anzeige im eingebetteten <iframe>
     (eigene Datei, keine fremde Bibliothek, kein Fremdabruf).
   - Kann das Gerät keine Dateien teilen (navigator.canShare), steht im Blatt der normale Download-Link (download-Attribut).
   - Im normalen Browser (Safari, Android, Desktop) bleibt alles wie vorher: kein Eingriff.
   - „Schließen“ bzw. „← Zurück“ ist immer sichtbar; Escape und die Zurück-Taste (Android, history) schließen ebenfalls.
   Kein Ton: Diese Datei startet keine Wiedergabe (ton_wache). Prüfung: werkzeuge/downloadtest.mjs (WebKit + Chromium). */
(function () {
  'use strict';
  const L = window.Lernstand;
  const DATEI = /\.(apkg|csv|pdf)$/i;
  const TYP = { apkg: 'application/octet-stream', csv: 'text/csv', pdf: 'application/pdf' };
  // Texte je Welt (englische Welt seit 2026-12-18: /en/materials/, SCHNACK-Episoden). Schliessen/Zurück stehen als ganzer Knopf
  // hier, die Download-Wache in bauen.py prüft sie wörtlich.
  const T = document.documentElement.lang === 'en' ? {
    apkg: { titel: 'Words as an Anki deck', text: 'Tap «Share / Save…» and choose <b>«AnkiMobile»</b> (or «Open in AnkiMobile») to add the cards to Anki. Without Anki: <b>«Save to Files»</b>.' },
    csv: { titel: 'Words as a spreadsheet (CSV)', text: 'Tap «Share / Save…» and choose for example <b>«Save to Files»</b> or a spreadsheet app like Numbers.' },
    pdf: { titel: 'Vocabulary sheet (PDF)' },
    teilen: 'Share / Save…', drucken: 'Share / Print', laden: 'Download file', ladenKurz: 'Download', laedt: 'Loading …', nochmal: 'Try again',
    schliessen: '<button class="btn btn-ghost" type="button" data-schliessen>Close</button>',
    zurueck: '<button class="btn btn-ghost btn-klein" type="button" data-schliessen><span aria-hidden="true">←</span> Back</button>',
    fehler: 'The file could not be loaded. Please check your internet connection.', fertig: '✓ Shared. You can close this sheet now.',
    abbruch: 'Cancelled. You can try again or close this sheet.', schiefgegangen: 'Sharing did not work. Please try again.',
    pdfFuss: 'Is part of the sheet cut off? With «Share / Print» you can print it, save it to Files or open it in Books.',
    pdfOhne: 'This device does not show PDF files inside the app. With «Share / Print» you can print the sheet, save it or open it in a PDF app.'
  } : {
    apkg: { titel: 'Vokabeln als Anki-Paket', text: 'Tippe auf „Teilen / Sichern…“ und wähle <b>„AnkiMobile“</b> (bzw. „In AnkiMobile öffnen“), um die Karten direkt in Anki zu übernehmen. Ohne Anki: <b>„In Dateien sichern“</b>.' },
    csv: { titel: 'Vokabeln als Tabelle (CSV)', text: 'Tippe auf „Teilen / Sichern…“ und wähle zum Beispiel <b>„In Dateien sichern“</b> oder eine Tabellen-App wie Numbers.' },
    pdf: { titel: 'Vokabelblatt (PDF)' },
    teilen: 'Teilen / Sichern…', drucken: 'Teilen / Drucken', laden: 'Datei herunterladen', ladenKurz: 'Herunterladen', laedt: 'Wird geladen …', nochmal: 'Erneut versuchen',
    schliessen: '<button class="btn btn-ghost" type="button" data-schliessen>Schließen</button>',
    zurueck: '<button class="btn btn-ghost btn-klein" type="button" data-schliessen><span aria-hidden="true">←</span> Zurück</button>',
    fehler: 'Die Datei konnte nicht geladen werden. Prüfe die Internetverbindung.', fertig: '✓ Weitergegeben. Du kannst das Blatt jetzt schließen.',
    abbruch: 'Abgebrochen. Du kannst es noch einmal versuchen oder das Blatt schließen.', schiefgegangen: 'Teilen hat nicht geklappt. Versuche es noch einmal.',
    pdfFuss: 'Wird das Blatt nicht ganz angezeigt? Über „Teilen / Drucken“ kannst du es drucken, in Dateien sichern oder in Bücher öffnen.',
    pdfOhne: 'Dieses Gerät zeigt PDF-Dateien nicht direkt in der App an. Über „Teilen / Drucken“ kannst du das Blatt drucken, sichern oder in einer PDF-App öffnen.'
  };
  const app = () => !!(L && L.app);
  const teilenMoeglich = () => typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File === 'function';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function dateiLink(a) {
    if (!a || !a.href) return null;
    let u; try { u = new URL(a.href, location.href); } catch (e) { return null; }
    if (u.origin !== location.origin || !DATEI.test(u.pathname)) return null;
    const name = decodeURIComponent(u.pathname.split('/').pop()), endung = name.split('.').pop().toLowerCase();
    return { url: u.pathname + u.search, name, endung };
  }

  // ---------------------------------------------------------------- Blatt (Dialog) mit Rückweg
  let offen = null;                                   // { dlg, zurueck: Element, verlauf: bool }
  function schliessen() {
    if (!offen) return;
    if (offen.verlauf && history.state && history.state.lexivoyaBlatt) { history.back(); return; }   // popstate räumt auf
    entfernen();
  }
  function entfernen() {
    if (!offen) return;
    const { dlg, zurueck } = offen; offen = null;
    try { if (dlg.open) dlg.close(); } catch (e) {}
    dlg.remove(); document.documentElement.classList.remove('blatt-offen');
    if (zurueck && zurueck.focus) zurueck.focus({ preventScroll: true });
  }
  addEventListener('popstate', () => { if (offen) entfernen(); });

  function oeffnen(html, klasse, ausloeser) {
    if (offen) entfernen();
    const dlg = document.createElement('dialog');
    dlg.className = 'dl-blatt ' + klasse; dlg.setAttribute('aria-labelledby', 'dl-blatt-titel');
    dlg.innerHTML = html;
    document.body.append(dlg);
    dlg.addEventListener('cancel', e => { e.preventDefault(); schliessen(); });    // Escape
    if (klasse === 'dl-blatt-klein') dlg.addEventListener('click', e => { if (e.target === dlg) schliessen(); });   // Tipp auf den Hintergrund
    dlg.querySelectorAll('[data-schliessen]').forEach(b => b.addEventListener('click', schliessen));
    offen = { dlg, zurueck: ausloeser, verlauf: false };
    try { history.pushState({ lexivoyaBlatt: true }, ''); offen.verlauf = true; } catch (e) {}
    document.documentElement.classList.add('blatt-offen');
    dlg.showModal();
    return dlg;
  }

  // Datei vorab laden; der Teilen-Knopf ruft navigator.share direkt im Tipp auf (Nutzer-Geste bleibt erhalten)
  function teilenVorbereiten(dlg, d, titel) {
    const knopf = dlg.querySelector('[data-teilen]'), meldung = dlg.querySelector('.dl-meldung'), ersatz = dlg.querySelector('.dl-ersatz');
    let datei = null;
    const ohneTeilen = () => { knopf.hidden = true; ersatz.hidden = false; };
    if (!teilenMoeglich()) { ohneTeilen(); return; }
    knopf.disabled = true; knopf.dataset.text = knopf.dataset.text || knopf.textContent; knopf.textContent = T.laedt;
    const laden = () => fetch(d.url, { credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then(b => {
        datei = new File([b], d.name, { type: TYP[d.endung] || b.type || 'application/octet-stream' });
        let ok = false; try { ok = navigator.canShare({ files: [datei] }); } catch (e) { ok = false; }
        if (!ok) return ohneTeilen();
        knopf.disabled = false; knopf.textContent = knopf.dataset.text; meldung.textContent = '';
      })
      .catch(() => { knopf.disabled = false; knopf.textContent = T.nochmal; datei = null; meldung.textContent = T.fehler; });
    knopf.addEventListener('click', () => {
      if (!datei) { knopf.disabled = true; knopf.textContent = T.laedt; laden(); return; }
      meldung.textContent = '';
      navigator.share({ files: [datei], title: titel }).then(() => { meldung.textContent = T.fertig; },
        e => { meldung.textContent = e && e.name === 'AbortError' ? T.abbruch : T.schiefgegangen; });
    });
    laden();
  }

  function blattDatei(d, a) {
    const art = T[d.endung];
    const dlg = oeffnen(`<div class="dl-blatt-innen">
      <h2 id="dl-blatt-titel">${art.titel}</h2>
      <p class="dl-datei"><span aria-hidden="true">${d.endung === 'apkg' ? '🗂️' : '📊'}</span> ${esc(d.name)}</p>
      <p class="hinweis">${art.text}</p>
      <div class="zeile-knoepfe">
        <button class="btn btn-primary" type="button" data-teilen>${T.teilen}</button>
        <a class="btn btn-ghost dl-ersatz" href="${esc(d.url)}" download="${esc(d.name)}" hidden>${T.laden}</a>
        ${T.schliessen}
      </div>
      <p class="dl-meldung" role="status" aria-live="polite"></p>
    </div>`, 'dl-blatt-klein', a);
    teilenVorbereiten(dlg, d, art.titel);
    dlg.querySelector('[data-teilen]').focus({ preventScroll: true });
  }

  // Eingebettet nur, wo der Browser PDFs selbst anzeigt (navigator.pdfViewerEnabled; iOS/iPadOS: WebKit zeigt PDFs immer,
  // navigator.standalone gibt es nur dort). Chrome auf Android kann es nicht und würde die Datei im Rahmen herunterladen:
  // dort steht statt des Rahmens der Hinweis auf „Teilen / Drucken“.
  const pdfAnzeige = () => navigator.pdfViewerEnabled === true || 'standalone' in navigator;
  function ansichtPdf(d, a) {
    const anzeige = pdfAnzeige() ? `<iframe class="pdf-rahmen" src="${esc(d.url)}" title="${T.pdf.titel}: ${esc(d.name)}"></iframe>
      <p class="pdf-fuss hinweis">${T.pdfFuss}</p>`
      : `<div class="pdf-ersatz"><p><span aria-hidden="true">📄</span> ${esc(d.name)}</p><p class="hinweis">${T.pdfOhne}</p></div>`;
    const dlg = oeffnen(`<div class="pdf-kopf">
        ${T.zurueck}
        <h2 id="dl-blatt-titel">${T.pdf.titel}</h2>
        <button class="btn btn-primary btn-klein" type="button" data-teilen>${T.drucken}</button>
        <a class="btn btn-primary btn-klein dl-ersatz" href="${esc(d.url)}" download="${esc(d.name)}" hidden>${T.ladenKurz}</a>
      </div>
      <p class="dl-meldung" role="status" aria-live="polite"></p>
      ${anzeige}`, 'dl-blatt-pdf', a);
    teilenVorbereiten(dlg, d, T.pdf.titel);
    dlg.querySelector('[data-schliessen]').focus({ preventScroll: true });
  }

  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || a.closest('dialog.dl-blatt') || !app()) return;          // im Browser: unverändert (Download wie bisher)
    const d = dateiLink(a); if (!d || !T[d.endung]) return;
    if (typeof HTMLDialogElement !== 'function') return;                // sehr alte Geräte: Verhalten wie bisher
    e.preventDefault();   // App: nie direkt auf die Datei navigieren
    if (d.endung === 'pdf') ansichtPdf(d, a); else blattDatei(d, a);
  });
  if (L) L.downloadBlatt = () => (offen ? offen.dlg : null);           // für Tests (werkzeuge/downloadtest.mjs)
})();
