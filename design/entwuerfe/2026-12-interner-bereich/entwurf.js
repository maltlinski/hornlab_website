/* Entwurf interner Bereich: Verhalten zum Durchklicken. Alle Daten sind Beispiele, nichts wird gespeichert. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const POSTER = (n) => (window.POSTER_DATEN && window.POSTER_DATEN[n]) || `../../../public/videos/${n}-poster.webp`;
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Logo (Pfade aus design/system/assets/Logos) ---------- */
fetchLogo();
function fetchLogo() {
  const ziel = $('[data-logo]');
  if (window.LOGO_SVG) ziel.innerHTML = window.LOGO_SVG;
  else ziel.innerHTML = '<img src="../../system/assets/Logos/hornlab-logo-inverse.svg" alt="" height="40">';
  const el = ziel.firstElementChild; el.setAttribute('height', 40); el.removeAttribute('width');
}
$$('[data-poster]').forEach((i) => (i.src = POSTER(i.dataset.poster)));

/* ---------- Plan für heute ---------- */
const UEB = {
  widerstand: { titel: 'Ausatmen mit Widerstand', ph: 'train', poster: '00-3', dazu: 'Wiederholung aus Lektion 00', hinweis: 'Blas gegen einen schmalen Spalt, ruhig und gleichmäßig.', achse: 'Höhe der Linie: Luftgeschwindigkeit', muster: [['Einatmen', 4, 0], ['Ausatmen', 8, 1]] },
  finden: { titel: 'Die Dichtung finden', ph: 'explore', poster: '01-2', dazu: 'Ohne Horn', hinweis: 'Taste mit den Zungenrändern nach den oberen Backenzähnen, ohne zu drücken.', achse: '', muster: [['Anlegen', 5, 1], ['Halten', 8, 2], ['Lösen', 4, 0]] },
  halten: { titel: 'Dichtung halten, Luft bewegen', ph: 'train', poster: '01-3', dazu: 'Ohne Horn', hinweis: 'Es ändert sich nur die Geschwindigkeit. Die Zungenränder bleiben liegen.', achse: 'Höhe der Linie: Luftgeschwindigkeit', muster: [['Einatmen', 4, 0], ['Langsam aus', 8, 1], ['Schnell aus', 4, 2]] },
  horn: { titel: 'Mit Dichtung am Horn', ph: 'apply', poster: '01-4', dazu: 'Mit Horn', hinweis: 'Ein Ton in bequemer Lage. Wie er klingt, ist heute egal.', achse: 'Höhe der Linie: Luftgeschwindigkeit', muster: [['Einatmen', 4, 0], ['Ton halten', 8, 1]] },
};
/* Kurze Runden im Wechsel statt jede Übung am Stück */
const PLAN = {
  5: [['finden', 1], ['halten', 2], ['finden', 1], ['halten', 1]],
  12: [['finden', 2], ['halten', 2], ['horn', 2], ['finden', 1], ['halten', 3], ['horn', 2]],
  20: [['widerstand', 4], ['finden', 2], ['halten', 3], ['horn', 3], ['finden', 2], ['halten', 3], ['horn', 3]],
};
const OHNE = { 5: PLAN[5], 12: [['finden', 2], ['halten', 3], ['widerstand', 2], ['finden', 2], ['halten', 3]], 20: [['widerstand', 3], ['finden', 3], ['halten', 4], ['widerstand', 2], ['finden', 3], ['halten', 5]] };
const WORT = ['', 'Eine', 'Zwei', 'Drei', 'Vier'];
const klasse = (k) => `f-${UEB[k].ph}${k === 'widerstand' ? ' wdh' : ''}`;
let plan = PLAN[12], minuten = 12;
function planen(e) {
  const ansatz = $('[name=ansatz]:checked').value, weh = ansatz === 'weh';
  if (e?.target.value === 'muede') $('[name=zeit][value="5"]').checked = true;
  minuten = +$('[name=zeit]:checked').value;
  plan = ($('#dienst').checked || ansatz !== 'frisch' ? OHNE : PLAN)[minuten];
  const arten = [...new Set(plan.map((p) => p[0]))], summe = (k) => plan.filter((p) => p[0] === k).reduce((a, p) => a + p[1], 0);
  $('#heute-titel').textContent = weh ? 'Heute Pause' : `${WORT[arten.length]} Übungen, ${minuten} Minuten`;
  $('#strich').setAttribute('aria-label', plan.map(([k, m]) => `${UEB[k].titel}, ${m} Minuten`).join('; '));
  $('#strich').innerHTML = plan.map(([k, m], n) => `<span class="${klasse(k)}" style="--min:${m};--n:${n}"></span>`).join('');
  $('#inhaltsliste').innerHTML = arten.map((k) => `<li><p class="strich__min"><i class="hl-glyph hl-glyph--${UEB[k].ph}"></i>${summe(k)} min</p><b>${UEB[k].titel}</b><small>${UEB[k].dazu}</small></li>`).join('');
  $('#strich').hidden = $('#inhaltsliste').hidden = weh; $('#zeitwahl').hidden = $('#dienstwahl').hidden = weh; $('#pause').hidden = !weh;
  $('#los').innerHTML = weh ? 'Betreuung schreiben' : 'Üben beginnen <svg class="i"><use href="#i-play"/></svg>'; $('#los').href = weh ? '#begleitung' : '#ueben';
}
$$('[name=zeit], [name=ansatz], #dienst').forEach((e) => e.addEventListener('change', planen));
planen();

/* ---------- Zwei Wochen ---------- */
const TAGE = [12, 10, 0, 14, 12, 0, 0, 8, 12, 0, 12, 15, 12, 0]; // Mi 9.12. bis Di 22.12.
const NAME = ['Mi', 'Do', 'Fr', 'Sa', 'So', 'Mo', 'Di'];
function tage() {
  $('#tage').innerHTML = TAGE.map((m, i) => { const h = i === 13;
    return `<div class="${m ? 'voll' : 'leer'}${h ? ' heute' : ''}" title="${NAME[i % 7]}: ${m ? m + ' min' : h ? 'noch nicht geübt' : 'Pause'}"><i style="${m ? `height:${m * 6}px` : h ? 'height:10px' : ''}"></i><span>${NAME[i % 7]}</span></div>`; }).join('');
  const g = TAGE.filter(Boolean);
  $('#tage-text').textContent = `An ${g.length} von 14 Tagen geübt, meist um ${Math.round(g.reduce((a, b) => a + b) / g.length)} Minuten. Pausen gehören dazu.`;
}
tage();

/* ---------- Üben: Luftgeschwindigkeit als Treppe, im Takt der Atmung ---------- */
let nr = 0, zeit = 0, laeuft = false, vorher = 0, aufnahme = false, takt = 0;
let bahn = [];
const HOEHE = [225, 150, 40];
function kurve(muster) {
  const summe = muster.reduce((a, m) => a + m[1], 0); let x = 14, d = '', ein = '', aus = ''; bahn = [];
  muster.forEach(([, s, h], i) => { const b = (s / summe) * 932; d += i ? `V${HOEHE[h]}` : `M${x} ${HOEHE[h]}`; const v = i ? HOEHE[muster[i - 1][2]] : HOEHE[h]; if (h) aus += `M${x} ${v}V${HOEHE[h]}H${x + b}`; else ein += `M${x} ${v}V${HOEHE[h]}H${x + b}`; bahn.push([x, b, HOEHE[h]]); x += b; d += `H${x}`; });
  $('#u-kurve').innerHTML = `<defs><clipPath id="lauf"><rect x="-40" y="-40" width="0" height="330"/></clipPath></defs><path class="k-grund" d="${d}"/><g clip-path="url(#lauf)"><path class="k-ein" d="${ein}"/><path class="k-lauf" d="${aus}"/></g><path id="kopf"/>`;
}
function uebung(n) {
  nr = n; zeit = 0;
  const u = UEB[plan[n][0]];
  $('#u-titel').textContent = u.titel; $('#u-hinweis').textContent = u.hinweis; $('#u-achse').textContent = u.achse;
  $('#u-poster').src = POSTER(u.poster); $('#t-ton').hidden = u.ph !== 'apply'; if (u.ph !== 'apply') ton(false);
  $('#t-weiter span').textContent = n === plan.length - 1 ? 'Fertig' : 'Weiter';
  kurve(u.muster); zeichnen();
}
function zeichnen() {
  const u = UEB[plan[nr][0]], ganz = plan[nr][1] * 60, summe = u.muster.reduce((a, m) => a + m[1], 0);
  let t = zeit % summe, i = 0, weg = 0;
  while (t >= u.muster[i][1]) { t -= u.muster[i][1]; weg += u.muster[i][1]; i++; }
  const wort = u.muster[i][0], rest = Math.max(0, Math.ceil(ganz - zeit));
  if ($('#u-wort').textContent !== wort) $('#u-wort').textContent = wort;
  $('#u-sek').textContent = Math.ceil(u.muster[i][1] - t);
  $('#u-rest').textContent = `noch ${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`;
  const anteil = ruhig ? (weg + u.muster[i][1]) / summe : (weg + t) / summe;
  const by = bahn[i][2], px = 14 + anteil * 932;
  $('#lauf rect').setAttribute('width', 40 + px); $('#kopf').setAttribute('d', `M${px} ${by}h.01`);
  const auf = (1 - Math.cos((zeit * Math.PI) / 5)) / 2, ab = Math.sin(zeit * 1.7) * 7; $('#sp-punkt').setAttribute('cx', 60 + auf * 96 + ab); $('#sp-punkt').setAttribute('cy', 46 + auf * 96 - ab);
  $$('#fortschritt i').forEach((e, k) => (e.style.width = k < nr ? '100%' : k > nr ? '0' : `${Math.min(100, (zeit / ganz) * 100)}%`));
  $('#fortschritt').setAttribute('aria-label', `Runde ${nr + 1} von ${plan.length}`);
}
function lauf(jetzt) { if (!laeuft) return;
  zeit += Math.min(.2, (jetzt - vorher) / 1000); vorher = jetzt;
  if (zeit >= plan[nr][1] * 60) return weiter();
  zeichnen(); takt = requestAnimationFrame(lauf); }
function an(ja) { cancelAnimationFrame(takt); laeuft = ja;
  $('#t-pause').innerHTML = `<svg class="i"><use href="#i-${ja ? 'pause' : 'play'}"/></svg><span>${ja ? 'Pause' : 'Fortsetzen'}</span>`;
  if (ja) { vorher = performance.now(); takt = requestAnimationFrame(lauf); } }
function weiter() { if (nr < plan.length - 1) { uebung(nr + 1); an(true); } else { an(false); ton(false); $('#uebung').hidden = true; $('#abschluss').hidden = false; $$('#fortschritt i').forEach((e) => (e.style.width = '100%')); } }
function start() {
  $('#uebung').hidden = false; $('#abschluss').hidden = true; $('#abschluss').reset(); $('#warnung').hidden = true;
  $('#fortschritt').innerHTML = plan.map(([k, m]) => `<span class="${klasse(k)}" style="--min:${m}"><i></i></span>`).join('');
  aufnahme = false; druck('#t-auf', false, 'Aufnehmen'); fenster(null);
  uebung(0); an(true);
}
function druck(id, ja, text) { $(id).setAttribute('aria-pressed', ja); if (text) $(id + ' span').textContent = text; }
$('#t-pause').onclick = () => an(!laeuft);
$('#t-neu').onclick = () => { zeit = 0; zeichnen(); };
$('#t-weiter').onclick = weiter;
function fenster(was) { for (const n of ['video', 'spiegel']) { const v = $('#u-' + n); v.hidden = !(n === was && v.hidden); druck('#t-' + n, !v.hidden); } }
$('#t-video').onclick = () => fenster('video'); $('#t-spiegel').onclick = () => fenster('spiegel');
/* Leertaste und Blätterpedal (sendet Bild-ab, Bild-auf oder Pfeile): das Horn bleibt in der Hand */
addEventListener('keydown', (e) => { if (!$('#s-ueben').classList.contains('an') || $('#uebung').hidden) return;
  if (['PageDown', 'ArrowRight'].includes(e.key)) weiter(); else if (['PageUp', 'ArrowLeft'].includes(e.key)) uebung(zeit > 3 || !nr ? nr : nr - 1);
  else if (e.key === ' ' && !e.target.closest('button, a')) an(!laeuft); else return; e.preventDefault(); });
$('#t-auf').onclick = () => { aufnahme = !aufnahme; druck('#t-auf', aufnahme, aufnahme ? 'Läuft' : 'Aufnehmen'); };
let ac, osz;
function ton(ja) {
  if (!ja) { if (osz) { osz.g.gain.linearRampToValueAtTime(0, ac.currentTime + .15); osz.o.stop(ac.currentTime + .2); osz = null; } return druck('#t-ton', false); }
  ac ??= new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 233.08;
  g.gain.value = 0; g.gain.linearRampToValueAtTime(.15, ac.currentTime + .15); o.connect(g).connect(ac.destination); o.start(); osz = { o, g }; druck('#t-ton', true);
}
$('#t-ton').onclick = () => ton(!osz);
$('#weh').onchange = (e) => ($('#warnung').hidden = !e.target.checked);
$('#abschluss').onsubmit = (e) => { e.preventDefault();
  const g = $('[name=gef]:checked'), li = document.createElement('li'); $('#e-heute')?.remove(); li.id = 'e-heute'; li.className = 'neu';
  const stufe = 3 - $$('[name=gef]').indexOf(g);
  li.innerHTML = `<time>Di 22.12.</time><span class="dauer">${minuten} min</span><p></p><i class="dicht dicht--${stufe}"></i><span class="teilt">${$('#weh').checked ? 'Schmerz gemeldet' : ''}</span>`;
  $('p', li).textContent = g.value; const n = $('#notiz').value.trim();
  if (n) $('p', li).append(Object.assign(document.createElement('small'), { textContent: n }));
  $('#eintraege').prepend(li); TAGE[13] = minuten; tage(); location.hash = 'protokoll';
  setTimeout(() => li.scrollIntoView({ block: 'center', behavior: ruhig ? 'auto' : 'smooth' }), 80);
};

/* ---------- Tonumfang: Halbtöne über notiert F, wie im Ansatzmodell (Nullpunkt der Person: e¹) ---------- */
const TON = ['F', 'Fis', 'G', 'As', 'A', 'B', 'H', 'c', 'cis', 'd', 'es', 'e', 'f', 'fis', 'g', 'as', 'a', 'b', 'h', 'c¹', 'cis¹', 'd¹', 'es¹', 'e¹', 'f¹', 'fis¹', 'g¹', 'as¹', 'a¹', 'b¹', 'h¹', 'c²', 'cis²', 'd²', 'es²', 'e²', 'f²', 'fis²', 'g²', 'as²', 'a²', 'b²', 'h²', 'c³'];
const WOCHEN = [['Vorher', 4, 40], ['Woche 1', 7, 33], ['Woche 2', 7, 31], ['Woche 3', 5, 34], ['Woche 4', 2, 36]], NULL = 23;
function umfang() {
  const y = (h) => 372 - h * 7.7, bx = (i) => 118 + i * 116, y0 = y(NULL);
  $('#umfang').innerHTML = `<svg viewBox="0 0 660 420" role="img" aria-labelledby="umfang-text"><line x1="66" x2="640" y1="${y0}" y2="${y0}" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/><text class="w" x="0" y="${y0 - 6}">Null-</text><text class="w" x="0" y="${y0 + 12}">punkt</text>` +
    WOCHEN.map(([n, u, o], i) => `<g class="woche"><title>${n}: ${TON[u]} bis ${TON[o]}</title><rect x="${bx(i) - 50}" y="0" width="100" height="420" fill="transparent"/>
      <path d="M${bx(i)} ${y0 - 20}V${y(o)}" stroke="var(--air)" stroke-width="22" stroke-linecap="round"/><path d="M${bx(i)} ${y0 + 20}V${y(u)}" stroke="var(--brass)" stroke-width="22" stroke-linecap="round"/>
      <text x="${bx(i)}" y="${y(o) - 20}" text-anchor="middle">${TON[o]}</text><text x="${bx(i)}" y="${y(u) + 30}" text-anchor="middle">${TON[u]}</text><text class="w" x="${bx(i)}" y="416" text-anchor="middle">${n}</text></g>`).join('') + '</svg>';
  $('#umfang-text').textContent = `Tonumfang ohne Druck, notiert, Nullpunkt ${TON[NULL]}. ` + WOCHEN.map(([n, u, o]) => `${n}: ${TON[u]} bis ${TON[o]}`).join('. ');
}
umfang();
$('#messen').onclick = () => ($('#messen-text').textContent = 'Du spielst vom Nullpunkt aus nach oben und unten und hörst auf, sobald du drücken musst. Das Mikrofon trägt die Grenze ein.');

/* ---------- Damals und heute ---------- */
$$('.welle').forEach((w) => { const ru = w.dataset.welle === '1' ? .55 : .14; let h = '';
  for (let i = 0; i < 56; i++) { const huell = Math.min(1, i / 6, (56 - i) / 9), z = Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1); h += `<i style="height:${Math.max(6, huell * (1 - ru * z) * 92)}%"></i>`; } w.innerHTML = h; });
$$('.spur .rund').forEach((b) => (b.onclick = () => { const l = $$('i', b.nextElementSibling); l.forEach((i) => i.classList.remove('lief')); clearInterval(b.t); let n = 0; b.t = setInterval(() => (n < l.length ? l[n++].classList.add('lief') : clearInterval(b.t)), 60); }));

/* ---------- Begleitung ---------- */
const STELLE = [[13, 318, 226], [40, 270, 232], [78, 372, 290]];
function stelle(n) { $$('[data-stelle]').forEach((b) => (+b.dataset.stelle === n ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  const [p, x, y] = STELLE[n]; $('#kopf-pos').style.width = p + '%'; $('#marke').setAttribute('cx', x); $('#marke').setAttribute('cy', y); }
$$('[data-stelle]').forEach((b) => (b.onclick = () => stelle(+b.dataset.stelle))); stelle(1);
$('#senden').onclick = () => { const t = $('#antwort'); if (!t.value.trim()) return t.focus(); const li = document.createElement('li'); li.className = 'eigen'; li.textContent = t.value; $('.antwort').before(li); t.value = ''; };

/* ---------- Suche in den Transkripten: führt zur Stelle, formuliert nichts neu ---------- */
const sauber = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
function suchen() {
  const w = $('#suche').value.toLowerCase().split(/\s+/).filter((x) => x.length > 2), ziel = $('#treffer');
  if (!w.length) return (ziel.innerHTML = '');
  const f = window.STELLEN.map((s) => [w.filter((x) => s[2].toLowerCase().includes(x)).length, s]).filter((x) => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 4);
  ziel.innerHTML = f.length ? f.map(([, [n, z, t]]) => `<li><a href="#kurs"><b>${n}</b><b>${z}</b><span>${sauber(t)}</span></a></li>`).join('') : '<li class="leise">Dazu sagt noch kein Video etwas. Stell die Frage deiner Betreuung.</li>';
}
$('#suche').oninput = suchen;

/* ---------- Team ---------- */
const P = [['Person A', '01 Zungendichtung', [10, 0, 12, 12, 0, 8, 12, 0, 12, 14, 0, 12, 6, 0], 'Gestern', 'Begleitet'], ['Person B', '01 Zungendichtung', [12, 12, 0, 12, 12, 0, 12, 5, 12, 0, 12, 12, 12, 0], 'Gestern', 'Begleitet'], ['Person C', '01 Zungendichtung', [0, 0, 5, 0, 0, 0, 12, 0, 0, 5, 0, 0, 12, 0], 'Gestern', 'Begleitet'], ['Person D', '00 Physik des Tons', [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 12, 12, 12], 'Heute', 'Begleitet'], ['Person E', '03 45°-Achse', null, 'Nicht freigegeben', 'Kurs']];
$('#personen').innerHTML = P.map(([n, l, t, z, a]) => `<tr><td><b>${n}</b></td><td>${l}</td><td>${t ? `<div class="mini" role="img" aria-label="An ${t.filter(Boolean).length} von 14 Tagen geübt">${t.map((m) => (m ? `<i style="height:${m * 2}px"></i>` : '<i class="leer"></i>')).join('')}</div>` : '<span class="leise">Nicht freigegeben</span>'}</td><td>${t ? z : ''}</td><td>${a}</td></tr>`).join('');

/* ---------- Seiten wechseln ---------- */
const TEAM = ['team', 'personen'];
function zeigen() {
  let s = location.hash.slice(1); if (!$('#s-' + s)) s = 'heute';
  $$('.seite').forEach((e) => e.classList.toggle('an', e.id === 's-' + s));
  $$('.leiste a').forEach((a) => (a.getAttribute('href') === '#' + s && !a.closest('.pfad') && !a.matches('.leiste__logo') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const team = TEAM.includes(s); $('#rahmen').classList.toggle('ist-team', team);
  $$('[data-ansicht]').forEach((b) => b.setAttribute('aria-pressed', (b.dataset.ansicht === 'team') === team));
  if (s === 'ueben') start(); else { an(false); ton(false); }
  scrollTo(0, 0);
}
$$('[data-ansicht]').forEach((b) => (b.onclick = () => (location.hash = b.dataset.ansicht === 'team' ? 'team' : 'heute')));
addEventListener('hashchange', () => { zeigen(); $('#inhalt').focus({ preventScroll: true }); }); zeigen();
