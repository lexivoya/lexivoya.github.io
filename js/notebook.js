/* Lexivoya · My notebook (englische Welt, Auftrag 2026-12-16-02d3b, Befund Andreas Reinert 17.12.2026): englische Fassung von
   „Mein Heft“ mit derselben Mechanik, nur mit den SCHNACK-Wörtern (Deutsch lernen). Eigener Lernstand der englischen Welt
   (lernstand.js, Schlüssel lexivoya.en.lernstand.v1): DE-Heft und EN-Notebook mischen nie Wörter.
   - Wörter stehen hier, sobald man sie auf der Episodenseite mit «Add to notebook» holt (L.notizHinzu).
   - Tinte: blass (neu) → kräftiger (geübt) → unterstrichen (gefestigt), wie im Heft (Leitner-Boxen in lernstand.js).
   - «Review today»: fällige Wörter im Schreibtest (hören → auf Deutsch schreiben); neue Wörter einmal üben (zählt, Tinte wird
     kräftiger); «Practise anyway» ist freies Training (zählt nicht).
   - «Practise pronunciation»: Wörter, die man mit «Practise again» vorgemerkt hat; ▶ Vorbild (L.abspielen, Tonquelle „wort“,
     nur nach Klick), abhaken mit «Sounds good». Keine Aufnahme (siehe Bericht 02d3b: aussprache.js trägt nur Englisch).
   Ton: nur L.abspielen aus einem Klick-Handler bzw. aus dem Schreibtest (lernstand.js, L.tonErlaubt). */
(function () {
  'use strict';
  const L = window.Lernstand, D = L.daten, $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const datum = s => new Date(s + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const kursKopf = k => `<h3 class="kurs-titel">${esc(k.sprache)} · ${esc(k.niveau)} <small>${esc(k.name)}${k.staffel ? ' · ' + esc(k.staffel) : ''}</small></h3>`;
  const meine = () => D.kurse.flatMap(k => L.notizWoerter(k.serie));
  const letzte = () => { const ids = D.kurse.flatMap(k => k.folgen); return ids.length ? D.folgen.find(f => f.id === ids[ids.length - 1]) : null; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  function heft() {
    const n = { neu: 0, geuebt: 0, fest: 0 }, alle = meine();
    if (!alle.length) {
      const f = letzte();
      $('#heft').innerHTML = `<div class="karte notiz-leer"><p><b>Your notebook is still empty.</b> Open an episode and tap «Add to notebook» under the word sheet: its words then appear here, ready to practise.</p>
        ${f ? `<div class="zeile-knoepfe"><a class="btn btn-primary btn-klein" href="${f.url}#words">Go to the word sheet: ${esc(L.folgeKontext(f.id))}</a></div>` : ''}</div>`;
      $('#heft-zahlen').textContent = '';
      return;
    }
    $('#heft').innerHTML = D.kurse.filter(k => L.notizWoerter(k.serie).length).map(k => kursKopf(k) + '<ul class="heft-liste">' + L.notizWoerter(k.serie).map(id => {
      const t = L.tinte(id); n[t]++; const w = D.woerter[id];
      return `<li class="tinte-${t}" data-wort="${esc(id)}"><span class="w" lang="de">${esc(w.de)}</span><span class="d">${esc(w.en)}</span></li>`; }).join('') + '</ul>').join('');
    $('#heft-zahlen').textContent = `${n.fest} fixed · ${n.geuebt} practised · ${n.neu} still new`;
  }

  function wiederholung() {
    const alle = meine(), box = $('#wiederholung'), faellig = L.faellige(alle), neu = alle.filter(id => L.tinte(id) === 'neu');
    if (!alle.length) { box.innerHTML = '<p>Nothing to review yet. Add the words of an episode to your notebook first.</p>'; return; }
    if (faellig.length) {
      box.innerHTML = `<p><b>${plural(faellig.length, 'word')}</b> ${faellig.length > 1 ? 'are' : 'is'} due for review today.</p>
        <div class="zeile-knoepfe"><button class="btn btn-primary" type="button" data-a="wdh">Start review</button></div>`;
      box.querySelector('[data-a="wdh"]').addEventListener('click', () => L.schreibtest(box, faellig, { fertig: alles }));
      return;
    }
    const naechste = L.naechsteFaelligkeit(alle);
    box.innerHTML = `<p>${neu.length ? `<b>${plural(neu.length, 'new word')}</b> ${neu.length > 1 ? 'are' : 'is'} waiting: listen, write it in German, and the notebook plans your reviews.`
        : naechste ? `Nothing is due today. Your next review is on <b>${datum(naechste)}</b>.` : 'Nothing is due today.'}</p>
      <div class="zeile-knoepfe">${neu.length ? '<button class="btn btn-primary btn-klein" type="button" data-a="neu">Practise new words</button>' : ''}
        <button class="btn btn-ghost btn-klein" type="button" data-a="frei">Practise anyway</button></div>
      <p class="hinweis">«Practise anyway» is free training: it does not count for your reviews, and the ink stays as it is.</p>`;
    const nb = box.querySelector('[data-a="neu"]');
    nb && nb.addEventListener('click', () => L.schreibtest(box, neu, { fertig: alles }));
    box.querySelector('[data-a="frei"]').addEventListener('click', () => L.schreibtest(box, alle, { wertet: false, fertig: alles }));
  }

  function aussprache() {
    const el = $('#aussprache-merk'), liste = L.ausspracheUeben().filter(id => D.woerter[id]);
    if (!liste.length) {
      el.innerHTML = '<p class="muted">No words marked for pronunciation practice. In the pronunciation practice of an episode, tap «Practise again» on a word that does not sound right yet: it waits here until you tick it off with «Sounds good».</p>';
      return;
    }
    el.innerHTML = `<ol class="ueben-liste">${liste.map(id => { const w = D.woerter[id];
      return `<li data-ueben="${esc(id)}"><span class="ue-wort" lang="de">${esc(w.de)}</span> <span class="muted">${esc(w.en)}</span>
        <span class="ue-knoepfe"><button class="hoer-knopf" type="button" data-audio="${esc(w.audio)}" aria-label="Listen to the model: ${esc(w.de)}">▶ Listen</button><button class="ue-gut" type="button" aria-pressed="false">Sounds good</button></span></li>`; }).join('')}</ol>
      <p class="hinweis">Listen to the model, say the word out loud and compare. Nothing is recorded or sent anywhere.</p>`;
    el.querySelectorAll('[data-ueben]').forEach(li => {
      li.querySelector('.hoer-knopf').addEventListener('click', e => L.abspielen(e.currentTarget.dataset.audio, e.currentTarget));
      li.querySelector('.ue-gut').addEventListener('click', () => { L.ausspracheMerken(li.dataset.ueben, 'gut'); aussprache(); });
    });
  }

  function alles() { heft(); aussprache(); }
  $('#export').addEventListener('click', () => {
    Promise.resolve(L.exportieren()).then(art => {
      $('#import-meldung').textContent = art === 'geteilt' ? 'Saved: the file is now wherever you put it in the share menu.'
        : art === 'abgebrochen' ? 'Not saved (cancelled).' : 'The file is downloading (lexivoya-notebook-….json).';
    }, () => { $('#import-meldung').textContent = 'Saving did not work. Please try again.'; });
  });
  $('#import').addEventListener('change', e => {
    const d = e.target.files[0]; if (!d) return;
    if (L.hatDaten() && !window.confirm('The notebook in this browser will be replaced by the file. Continue?')) { e.target.value = ''; return; }
    L.importieren(d).then(() => { $('#import-meldung').textContent = 'Notebook loaded.'; wiederholung(); alles(); })
      .catch(err => { $('#import-meldung').textContent = err.message || 'The file could not be read.'; });
    e.target.value = '';
  });
  $('#loeschen').addEventListener('click', () => {
    if (!window.confirm('Delete your whole notebook in this browser? This cannot be undone (unless you saved a file).')) return;
    L.loeschen(); $('#import-meldung').textContent = 'Notebook deleted.'; wiederholung(); alles();
  });
  document.addEventListener('folgen', () => { wiederholung(); alles(); });
  if (!L.speicherOk) $('#speicher-hinweis').hidden = false;
  wiederholung(); alles();
})();
