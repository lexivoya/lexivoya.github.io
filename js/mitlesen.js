/* Lexivoya · CHINWAG-Mitlesen unter dem Video (ENTWURF, Website-Auftrag W2 Punkt 5; Schalter CHINWAG_MITLESEN in bauen.py, Andreas
   entscheidet). Keine eigene Tonquelle: liest die Zeit des YouTube-Players (L.videoJetzt) und springt über den Weg der Kapitel-Knöpfe
   (Klick-Handler in lektion.js auf data-t). Zeiten aus der eingefrorenen Timeline der Folge. */
(function () {
  'use strict';
  const L = window.Lernstand, root = document.getElementById('mitlesen');
  if (!root || !L) return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduziert = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let Z = null, cur = -1, full = false, follow = true, showTr = true, programmatic = false, progT = null, zentrierT = null;

  function render() {
    $('ml-lines').innerHTML = Z.map((z, i) => `<div class="mu ${z[3] === 'de' ? 'de' : 'en'}" data-i="${i}" data-t="${z[0] + 0.01}"><p lang="${z[3]}">${esc(z[4])}</p>` +
      (showTr && z[5] ? `<p class="tr" lang="de">${esc(z[5])}</p>` : '') + '</div>').join('');
    cur = -1; update(true);
  }
  function index(t) { let i = 0; for (let k = 0; k < Z.length; k++) { if (Z[k][0] <= t + 0.001) i = k; else break; } return i; }
  function update(force) {
    if (!Z) return;
    const t = L.videoJetzt ? L.videoJetzt() : null;
    const i = t === null ? 0 : index(t);
    if (i === cur && !force) return;
    cur = i;
    [...$('ml-lines').children].forEach((e, k) => { e.classList.toggle('on', k === i && t !== null); e.classList.toggle('near', Math.abs(k - i) === 1); });
    requestAnimationFrame(zentrieren); clearTimeout(zentrierT); zentrierT = setTimeout(zentrieren, 650);
  }
  function eigenesScrollen() { programmatic = true; clearTimeout(progT); progT = setTimeout(() => { programmatic = false; }, 700); }
  function zentrieren() {
    const e = $('ml-lines').children[cur], v = $('ml-view'); if (!e) return;
    if (!full) { if (v.scrollTop) v.scrollTop = 0; $('ml-lines').style.transform = `translateY(${v.clientHeight / 2 - (e.offsetTop + e.offsetHeight / 2)}px)`; }
    else if (follow) { const ziel = Math.max(0, e.offsetTop + e.offsetHeight / 2 - v.clientHeight / 2); if (Math.abs(v.scrollTop - ziel) < 2) return;
      eigenesScrollen(); v.scrollTo({ top: ziel, behavior: reduziert ? 'auto' : 'smooth' }); }
  }
  setInterval(() => { if (Z && document.visibilityState === 'visible') update(false); }, 250);

  $('ml-lines').addEventListener('click', e => {        // Tipp auf einen Satz: das Springen macht lektion.js (data-t, Klick-Handler)
    if (e.target.closest('.mu')) { follow = true; $('ml-back').hidden = true; }
  });
  $('ml-tr').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
    [...$('ml-tr').children].forEach(x => x.setAttribute('aria-pressed', String(x === b))); showTr = b.dataset.v === '1'; render(); });
  $('ml-full').addEventListener('click', () => { full = !full; root.classList.toggle('full', full);
    $('ml-full').textContent = full ? $('ml-full').dataset.lMit : $('ml-full').dataset.lGanz; follow = true; $('ml-back').hidden = true; update(true); });
  const loesen = () => { if (full) { follow = false; programmatic = false; $('ml-back').hidden = false; } };
  $('ml-view').addEventListener('scroll', () => { if (programmatic) eigenesScrollen(); else loesen(); });
  for (const t of ['wheel', 'touchmove']) $('ml-view').addEventListener(t, loesen, { passive: true });
  $('ml-back').addEventListener('click', () => { follow = true; $('ml-back').hidden = true; update(true); });
  addEventListener('resize', () => update(true));
  fetch(root.dataset.mlDaten).then(r => r.json()).then(d => { Z = d; render(); });
  L.mitlesen = { index: () => cur, daten: () => Z };   // für die Browser-Tests
})();
