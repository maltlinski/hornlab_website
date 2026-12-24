/**
 * Website-Editor: Kopfleiste, Rahmen mit der Seite, Seitenleiste und Veröffentlichen verbinden
 * (src/pages/bearbeiten/index.astro, Ablauf docs/bearbeiten.md).
 *
 * - Navigieren geht wie auf der Website (Menü, Links, Sprachumschalter) oder über „Seite“ oben; Änderungen bleiben
 *   dabei erhalten, sie gelten für die ganze Website und stehen im Browser, bis sie veröffentlicht sind.
 * - Tasten: Strg/⌘+Z Rückgängig, Strg/⌘+Umschalt+Z oder Strg+Y Wiederholen, Strg/⌘+S zeigt, dass alles gesichert ist.
 * - Videos: „Video bearbeiten“ am Player oder in der Seitenleiste öffnet das Video-Fenster (studio.ts); hochgeladene
 *   Dateien liegen bis zum Veröffentlichen im Browser (dateien.ts).
 */
import { schluessel, textstellen, type Pfad, type Sprache } from '../../lib/bearbeiten';
import { Zustand } from './zustand';
import { rahmenEinrichten, type Rahmen, type Treffer } from './rahmen';
import { auspacken, bloeckeEinrichten, type Auswahl, type Bloecke } from './bloecke';
import { abschnitt, aenderungenListe, felderAktualisieren, h, lektion, neueLektion, ortVon, wiki, zuhoeren, type FeldOptionen } from './formular';
import { fehlerText, herunterladen, schluesselLesen, schluesselMerken, textDateien, veroeffentlichen, type Ziel } from './veroeffentlichen';
import { aufraeumen, gebraucht, uploads } from './dateien';
import { studioEinrichten, type VideoKontext } from './studio';
import { videosEinrichten } from './videos';

interface Seite {
  name: string;
  de: string;
  en: string;
  bereiche: string[];
}
const daten = JSON.parse(document.querySelector('[data-be-daten]')!.textContent!) as {
  dateien: Record<string, string>;
  seiten: Seite[];
  ziel: Ziel;
  /** Dateien in public/videos/ beim Bauen */
  vorhanden: string[];
  /** erste Zeile der Transkripte (.txt) */
  kopfzeilen: Record<string, string>;
};
const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');
const TEXTE = 'src/settings/texte.json';
const WIKI = Object.keys(daten.dateien).find((d) => d.includes('/wiki/'))!;

const z = new Zustand(daten.dateien);
/** Lektionen, auch neu angelegte */
const lektionen = () => Object.keys(z.original).filter((d) => d.includes('/lektionen/')).sort();
const kontext: VideoKontext = { z, base: BASE, vorhanden: new Set(daten.vorhanden) };
const studio = studioEinrichten(kontext);
const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const $$ = <T extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];

const rahmenEl = $<HTMLIFrameElement>('[data-be-rahmen]');
const seiteWahl = $<HTMLSelectElement>('[data-be-seite]');
const mitte = $('[data-be-mitte]');
const teilSeite = $('[data-be-teil="seite"]');
const teilAlle = $('[data-be-alle]');
const suche = $<HTMLInputElement>('[data-be-suche]');
const liste = $('[data-be-liste]');
const stand = $('[data-be-stand]');
const laden = $('[data-be-laden]');

let rahmen: Rahmen | null = null;
let bloecke: Bloecke | null = null;
let videos: { aufraeumen: () => void } | null = null;
let sprache: Sprache = 'de';
let seite: Seite | undefined;
let pfad = '';

// -----------------------------------------------------------------------------------------------------------------
// Seite im Rahmen

/** Pfad ohne Basis und ohne führenden Schrägstrich: „kurs/01/“, „en/course/01/“ */
const ohneBasis = (p: string) => (p.startsWith(BASE) ? p.slice(BASE.length) : p.replace(/^\//, ''));
const seiteFuer = (p: string): Seite | undefined => {
  const genau = daten.seiten.find((s) => s.de === p || s.en === p);
  if (genau) return genau;
  return daten.seiten
    .filter((s) => (s.de && p.startsWith(s.de)) || (s.en !== 'en/' && p.startsWith(s.en)))
    .sort((a, b) => b.de.length - a.de.length)[0] ?? daten.seiten[0];
};

/** Seite im Rahmen öffnen. Der Pfad kann aus der Adresse kommen (?seite=…): jeder Teil wird kodiert, damit er auf dieser Website bleibt */
function oeffnen(p: string) {
  laden.hidden = false;
  rahmenEl.src = BASE + p.replace(/^\/+/, '').split('/').map((teil) => encodeURIComponent(teil)).join('/');
}

const start = (new URLSearchParams(location.search).get('seite') ?? '').replace(/^\/+/, '').replace(/^bearbeiten\/?/, '');
// erst die hochgeladenen Dateien aus dem Browser holen (Vorschau), Unbenutztes wegräumen, dann die Seite laden
uploads
  .laden()
  .then(() => aufraeumen(z))
  .then(() => Promise.all([...uploads.pfade].map((p) => uploads.url(p))))
  .catch(() => {})
  .finally(() => oeffnen(start));

rahmenEl.addEventListener('load', () => {
  rahmen?.aufraeumen();
  bloecke?.aufraeumen();
  videos?.aufraeumen();
  rahmen = null;
  bloecke = null;
  videos = null;
  let doc: Document;
  try {
    doc = rahmenEl.contentDocument!;
    if (!doc?.body) return;
  } catch {
    return; // fremde Seite
  }
  laden.hidden = true;
  pfad = ohneBasis(rahmenEl.contentWindow!.location.pathname);
  sprache = doc.documentElement.lang.startsWith('en') ? 'en' : 'de';
  seite = seiteFuer(pfad);
  // Kopfleiste und Adresse auf die neue Seite stellen
  if (seite) seiteWahl.value = seite.de;
  $$('[data-be-sprache]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.beSprache === sprache)));
  $<HTMLAnchorElement>('[data-be-fertig]').href = `${BASE}${pfad}${rahmenEl.contentWindow!.location.hash}`;
  history.replaceState(null, '', `?seite=${encodeURIComponent(pfad)}`);
  document.title = `${doc.title.replace(/ · hornlab$/, '') || 'hornlab'} bearbeiten · hornlab`;

  // Ausgeblendete Abschnitte und Karten zeigen (blass), dann Texte suchen
  auspacken(doc);
  // Rahmen zuerst: die Blöcke binden neue und kopierte Felder darüber an
  rahmen = rahmenEinrichten(doc, z, {
    sprache,
    bereiche: seite?.bereiche ?? [],
    inLeiste: zeigeInLeiste,
    fokus: () => {},
    feldTaste: (el, taste) => bloecke?.feldTaste(el, taste) ?? false,
  });
  bloecke = bloeckeEinrichten(doc, z, { auswahl: auswahlZeigen, rahmen, sprache });
  rahmen.markieren(markieren.getAttribute('aria-pressed') === 'true');
  videos = videosEinrichten(doc, kontext, { sprache, oeffnen: (l, i) => studio.oeffnen(l, i, sprache) });
  // Tasten auch, wenn der Cursor in der Seite steht
  doc.addEventListener('keydown', tasten);
  seiteZeichnen();
});

// -----------------------------------------------------------------------------------------------------------------
// Seitenleiste

const aufSeite = (datei: string, p: Pfad) => !!rahmen?.treffer.some((t) => t.stelle.datei === datei && schluessel(t.stelle.datei, t.stelle.pfad) === schluessel(datei, p));
const feldOptionen: FeldOptionen = { aufSeite };

/** offene Gruppen merken, damit Neuzeichnen nichts zuklappt */
const offene = (w: HTMLElement) => new Set($$('[open][data-be-gruppe]').filter((d) => w.contains(d)).map((d) => d.dataset.beGruppe!));
const wiederOeffnen = (w: HTMLElement, s: Set<string>) =>
  w.querySelectorAll<HTMLDetailsElement>('[data-be-gruppe]').forEach((d) => s.has(d.dataset.beGruppe!) && (d.open = true));

function seiteZeichnen() {
  const merk = offene(teilSeite);
  const texte = z.wert(TEXTE, []) as Record<string, { titel?: string; abschnitte?: Record<string, unknown> }>;
  const bereiche = seite?.bereiche ?? [];
  const treffer = rahmen?.treffer ?? [];
  const hatTreffer = (bereich: string, ab?: string) =>
    treffer.some((t) => t.stelle.bereich === bereich && (!ab || t.stelle.gruppe[2] === ab));
  const teile: (HTMLElement | null)[] = [
    h('p', { class: 'be-teil__einleitung body-s', text: `Alles von „${seite?.name ?? 'dieser Seite'}“ in ${sprache === 'en' ? 'Englisch und Deutsch' : 'Deutsch und Englisch'}. Was nicht sichtbar auf der Seite steht (Titel im Browser, Beschriftungen), ist so markiert.` }),
  ];
  let erste = true;
  for (const b of bereiche) {
    if (texte[b]?.abschnitte) {
      for (const ab of Object.keys(texte[b].abschnitte!)) {
        teile.push(abschnitt(z, TEXTE, b, ab, sprache, feldOptionen, erste && hatTreffer(b, ab)));
        if (hatTreffer(b, ab)) erste = false;
      }
    }
  }
  // Lektionen und Wiki, die auf der Seite stehen
  const aufKurs = bereiche.includes('kurs');
  const lektionenHier = lektionen().filter(
    (d) => (aufKurs && z.istNeu(d)) || (bereiche.includes(String(z.wert(d, ['nummer']))) && (bereiche.includes('lektion') || treffer.some((t) => t.stelle.datei === d))),
  );
  if (lektionenHier.length || aufKurs) {
    teile.push(h('h2', { class: 'be-zwischen eyebrow', text: lektionenHier.length > 1 ? 'Lektionen' : 'Inhalt der Lektion' }));
    lektionenHier.forEach((d) => teile.push(lektion(z, d, sprache, feldOptionen, lektionenHier.length === 1 || z.istNeu(d))));
    if (aufKurs) teile.push(neueLektionKnopf());
  }
  if (bereiche.includes('wiki')) {
    teile.push(h('h2', { class: 'be-zwischen eyebrow', text: 'Begriffe' }));
    teile.push(wiki(z, WIKI, sprache, feldOptionen, true));
  }
  teile.push(h('h2', { class: 'be-zwischen eyebrow', text: 'Auf jeder Seite' }));
  for (const ab of Object.keys(texte.allgemein?.abschnitte ?? {})) teile.push(abschnitt(z, TEXTE, 'allgemein', ab, sprache, feldOptionen));
  teilSeite.replaceChildren(...teile.filter((x): x is HTMLElement => !!x));
  if (merk.size) wiederOeffnen(teilSeite, merk);
  felderAktualisieren(teilSeite, z);
}

/** „Alle Inhalte“: alles nach Dateien geordnet, Gruppen füllen sich erst beim Aufklappen; mit Suche flach */
function alleZeichnen() {
  const merk = offene(teilAlle);
  const begriff = suche.value.trim().toLowerCase();
  if (begriff.length >= 2) {
    const treffer = [...textstellen(z.daten, 'de'), ...textstellen(z.daten, 'en')].filter(
      (s) => s.anzeige.toLowerCase().includes(begriff) || s.ort.toLowerCase().includes(begriff),
    );
    // je Text einmal (Deutsch und Englisch zusammen)
    const gesehen = new Set<string>();
    const eindeutig = treffer.filter((s) => {
      const k = `${s.datei}|${JSON.stringify(s.pfad.slice(0, -1))}|${String(s.pfad[s.pfad.length - 1]).replace(/_en$|^de$|^en$/, '')}`;
      if (gesehen.has(k)) return false;
      gesehen.add(k);
      return true;
    });
    const felder = eindeutig.slice(0, 60).map((s) => {
      const letzter = String(s.pfad[s.pfad.length - 1]);
      const basis = s.pfad.slice(0, -1);
      const [de, en]: Pfad[] =
        letzter === 'de' || letzter === 'en' ? [[...basis, 'de'], [...basis, 'en']] : [[...basis, letzter.replace(/_en$/, '')], [...basis, `${letzter.replace(/_en$/, '')}_en`]];
      const el = h('div', { class: 'be-treffer' });
      el.append(suchFeld(s.datei, s.ort, de, en));
      return el;
    });
    teilAlle.replaceChildren(
      h('p', { class: 'be-teil__einleitung caption', text: eindeutig.length ? `${eindeutig.length} ${eindeutig.length === 1 ? 'Text' : 'Texte'} gefunden${eindeutig.length > 60 ? ', die ersten 60' : ''}.` : 'Nichts gefunden.' }),
      ...felder,
    );
    felderAktualisieren(teilAlle, z);
    return;
  }
  const texte = z.wert(TEXTE, []) as Record<string, { titel?: string; abschnitte?: Record<string, unknown> }>;
  const faul = (titel: string, schl: string, fuellen: () => HTMLElement[]) => {
    const d = h('details', { class: 'be-gruppe', 'data-be-gruppe': schl }, h('summary', { class: 'be-gruppe__titel label', text: titel }));
    d.addEventListener('toggle', () => {
      if (d.open && d.children.length === 1) {
        d.append(...fuellen());
        felderAktualisieren(d, z);
      }
    });
    return d;
  };
  teilAlle.replaceChildren(
    h('h2', { class: 'be-zwischen eyebrow', text: 'Texte der Seiten' }),
    ...Object.entries(texte)
      .filter(([k, s]) => !k.startsWith('_') && s.abschnitte)
      .map(([k, s]) => faul(s.titel ?? k, `alle|${k}`, () => Object.keys(s.abschnitte!).map((ab) => abschnitt(z, TEXTE, k, ab, sprache, feldOptionen)))),
    h('h2', { class: 'be-zwischen eyebrow', text: 'Lektionen' }),
    ...lektionen().map((d) => lektion(z, d, sprache, feldOptionen, z.istNeu(d))),
    neueLektionKnopf(),
    h('h2', { class: 'be-zwischen eyebrow', text: 'Wiki' }),
    wiki(z, WIKI, sprache, feldOptionen),
  );
  wiederOeffnen(teilAlle, merk);
  teilAlle.querySelectorAll<HTMLDetailsElement>('details[open]').forEach((d) => d.dispatchEvent(new Event('toggle')));
  felderAktualisieren(teilAlle, z);
}

/** Suchtreffer: ein Text in beiden Sprachen, der Ort steht als Name darüber */
function suchFeld(datei: string, ort: string, de: Pfad, en: Pfad): HTMLElement {
  const g = h('div');
  const p = sprache === 'en' ? en : de;
  const sichtbar = aufSeite(datei, p);
  const zeile = (s: Sprache, pfadS: Pfad) =>
    h('div', { class: 'be-f__sprache' },
      h('span', { class: 'be-f__kurz', text: s.toUpperCase(), 'aria-hidden': 'true' }),
      h('textarea', { rows: 1, lang: s, 'data-be-wert': '', 'data-typ': 'text', 'data-datei': datei, 'data-pfad': JSON.stringify(pfadS), 'aria-label': `${ort}, ${s === 'de' ? 'Deutsch' : 'Englisch'}` }),
    );
  g.append(
    h('div', { class: 'be-f', 'data-be-f': '', 'data-datei': datei, 'data-pfad': JSON.stringify(p) },
      h('div', { class: 'be-f__kopf' },
        h('span', { class: 'be-f__name label', text: ort }),
        sichtbar ? h('button', { type: 'button', class: 'be-mini', 'data-be-zeigen': '', 'data-datei': datei, 'data-pfad': JSON.stringify(p), text: 'Auf der Seite zeigen' }) : null,
      ),
      zeile('de', de),
      zeile('en', en),
      h('p', { class: 'be-f__hinweis caption', 'data-be-hinweis': '', role: 'status' }),
    ),
  );
  return g;
}

function aenderungenZeichnen() {
  liste.replaceChildren(aenderungenListe(z));
  $<HTMLButtonElement>('[data-be-alle-verwerfen]').hidden = !z.aenderungen.some((a) => !a.veroeffentlicht);
}

/** Text von der Seite in der Seitenleiste zeigen */
function zeigeInLeiste(t: Treffer) {
  leisteAuf(true);
  reiter('seite');
  const sel = `[data-be-f][data-datei="${CSS.escape(t.stelle.datei)}"][data-pfad="${CSS.escape(JSON.stringify(t.stelle.pfad))}"]`;
  let f = teilSeite.querySelector<HTMLElement>(sel);
  if (!f) {
    reiter('alle');
    suche.value = t.stelle.anzeige.slice(0, 40);
    alleZeichnen();
    f = teilAlle.querySelector<HTMLElement>(sel) ?? teilAlle.querySelector('[data-be-f]');
  }
  if (!f) return;
  for (let d = f.closest('details'); d; d = d.parentElement?.closest('details') ?? null) d.open = true;
  f.scrollIntoView({ block: 'center' });
  f.querySelector<HTMLTextAreaElement>(`textarea[lang="${sprache}"]`)?.focus({ preventScroll: true });
}

for (const w of [teilSeite, teilAlle, liste]) zuhoeren(w, z, { ...feldOptionen, zeigen: (d, p) => rahmen?.zeigen(d, p) });

// Lektionen und Videos in der Seitenleiste
const neueLektionKnopf = () =>
  h('div', { class: 'be-gruppe__aktion' },
    h('button', { type: 'button', class: 'hl-btn hl-btn--secondary hl-btn--s', 'data-be-neue-lektion': '' }, h('span', { text: 'Neue Lektion' })));
function allesNeu() {
  seiteZeichnen();
  if (teilAlle.children.length) alleZeichnen();
}
for (const w of [teilSeite, teilAlle]) {
  w.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const st = t.closest<HTMLElement>('[data-be-studio]')?.dataset.beStudio;
    if (st) {
      const [datei, i] = st.split('|');
      studio.oeffnen(datei, Number(i), sprache);
    }
    if (t.closest('[data-be-neue-lektion]')) {
      const nummern = lektionen().map((d) => Number(z.wert(d, ['nummer']) ?? d.replace(/\D/g, '')));
      const nr = String(Math.max(-1, ...nummern) + 1).padStart(2, '0');
      const datei = `src/content/lektionen/${nr}.yaml`;
      z.anmelden(datei);
      z.setze(datei, [], neueLektion(nr));
      allesNeu();
      const g = w.querySelector<HTMLDetailsElement>(`[data-be-gruppe="${CSS.escape(datei)}"]`);
      if (g) {
        g.open = true;
        g.scrollIntoView({ block: 'start' });
        g.querySelector<HTMLTextAreaElement>('textarea')?.focus({ preventScroll: true });
      }
    }
    const weg = t.closest<HTMLElement>('[data-be-lektion-weg]')?.dataset.beLektionWeg;
    if (weg && confirm('Die neue Lektion verwerfen? Mit Strg+Z holst du sie zurück.')) {
      z.zuruecksetzen(weg, []);
      allesNeu();
    }
  });
}
suche.addEventListener('input', () => alleZeichnen());

// Reiter (Pfeiltasten wechseln, wie im Designsystem für Tabs)
const reiterKnoepfe = $$<HTMLButtonElement>('[data-be-reiter]');
function reiter(name: string) {
  for (const b of reiterKnoepfe) {
    const an = b.dataset.beReiter === name;
    b.setAttribute('aria-selected', String(an));
    b.tabIndex = an ? 0 : -1;
    $(`[data-be-teil="${b.dataset.beReiter}"]`).hidden = !an;
  }
  if (name === 'alle' && !teilAlle.children.length) alleZeichnen();
  if (name === 'aenderungen') aenderungenZeichnen();
}
reiterKnoepfe.forEach((b, i) => {
  b.addEventListener('click', () => reiter(b.dataset.beReiter!));
  b.addEventListener('keydown', (e) => {
    const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!n) return;
    const neu = reiterKnoepfe[(i + n + reiterKnoepfe.length) % reiterKnoepfe.length];
    reiter(neu.dataset.beReiter!);
    neu.focus();
  });
});

const leisteSchalter = $<HTMLButtonElement>('[data-be-leiste-schalter]');
const LEISTE = 'hornlab-bearbeiten-leiste';
function leisteAuf(an: boolean) {
  mitte.toggleAttribute('data-ohne-leiste', !an);
  leisteSchalter.setAttribute('aria-expanded', String(an));
  try {
    localStorage.setItem(LEISTE, an ? '1' : '0');
  } catch {
    /* egal */
  }
}
leisteSchalter.addEventListener('click', () => leisteAuf(mitte.hasAttribute('data-ohne-leiste')));
// anfangs zu: die Seite bekommt den Platz (wie ein Dokument); die Wahl merkt sich der Browser
let leisteGemerkt: string | null = null;
try {
  leisteGemerkt = localStorage.getItem(LEISTE);
} catch {
  /* egal */
}
leisteAuf(leisteGemerkt === '1' && !matchMedia('(max-width: 1100px)').matches);

// -----------------------------------------------------------------------------------------------------------------
// Kopfleiste

seiteWahl.addEventListener('change', () => {
  const s = daten.seiten.find((x) => x.de === seiteWahl.value);
  if (s) oeffnen(sprache === 'en' ? s.en : s.de);
});
for (const b of $$('[data-be-sprache]')) {
  b.addEventListener('click', () => {
    const ziel = b.dataset.beSprache as Sprache;
    if (ziel === sprache) return;
    // dieselbe Seite in der anderen Sprache (hreflang der Seite), sonst über den Seitenplan
    const alt = rahmenEl.contentDocument?.querySelector<HTMLLinkElement>(`link[rel="alternate"][hreflang="${ziel}"]`)?.href;
    if (alt) oeffnen(ohneBasis(new URL(alt).pathname));
    else if (seite) oeffnen(ziel === 'en' ? seite.en : seite.de);
  });
}
for (const b of $$('[data-be-ansicht]')) {
  b.addEventListener('click', () => {
    $$('[data-be-ansicht]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    $('[data-be-flaeche]').dataset.ansicht = b.dataset.beAnsicht;
  });
}
const markieren = $<HTMLButtonElement>('[data-be-markieren]');
markieren.addEventListener('click', () => {
  const an = markieren.getAttribute('aria-pressed') !== 'true';
  markieren.setAttribute('aria-pressed', String(an));
  rahmen?.markieren(an);
});

// Menüband „Abschnitt“: bedient den Abschnitt oder die Karte, in die zuletzt geklickt wurde
const blockGruppe = $('.be-band__gruppe--block');
function auswahlZeigen(a: Auswahl | null) {
  blockGruppe.toggleAttribute('data-aktiv', !!a);
  $('[data-be-auswahl]').textContent = a ? `${a.art}: ${a.name}` : 'Klick in einen Abschnitt, um ihn zu bearbeiten';
  $('#be-g-block').textContent = a?.art ?? 'Abschnitt';
  const vor = $<HTMLButtonElement>('[data-be-block="vor"]');
  const nach = $<HTMLButtonElement>('[data-be-block="nach"]');
  const aus = $<HTMLButtonElement>('[data-be-block="aus"]');
  vor.disabled = !a || a.erster;
  nach.disabled = !a || a.letzter;
  aus.disabled = !a || a.art === 'Feld';
  $<HTMLButtonElement>('[data-be-block="kopie"]').disabled = !a || !a.kopierbar;
  $<HTMLButtonElement>('[data-be-block="weg"]').disabled = !a;
  // Felder kommen in den gewählten Abschnitt (hinter das gewählte Feld), einen neuen Abschnitt gibt es immer
  $$<HTMLButtonElement>('[data-be-einfuegen]').forEach((b) => (b.disabled = b.dataset.beEinfuegen !== 'abschnitt' && !a));
  vor.querySelector('span')!.textContent = a?.quer ? 'Nach links' : 'Nach oben';
  nach.querySelector('span')!.textContent = a?.quer ? 'Nach rechts' : 'Nach unten';
  vor.querySelector('svg')!.style.rotate = a?.quer ? '-90deg' : '';
  nach.querySelector('svg')!.style.rotate = a?.quer ? '-90deg' : '';
  $('[data-be-aus-text]').textContent = a?.aus ? 'Einblenden' : 'Ausblenden';
}
$('[data-be-block="vor"]').addEventListener('click', () => bloecke?.verschieben(-1));
$('[data-be-block="nach"]').addEventListener('click', () => bloecke?.verschieben(1));
$('[data-be-block="aus"]').addEventListener('click', () => bloecke?.umschalten());
$('[data-be-block="kopie"]').addEventListener('click', () => bloecke?.duplizieren());
$('[data-be-block="weg"]').addEventListener('click', () => bloecke?.loeschen());
$$<HTMLButtonElement>('[data-be-einfuegen]').forEach((b) =>
  b.addEventListener('click', () => bloecke?.einfuegen(b.dataset.beEinfuegen as Parameters<Bloecke['einfuegen']>[0])),
);
$('[data-be-rueckgaengig]').addEventListener('click', () => z.zurueck());
$('[data-be-wiederholen]').addEventListener('click', () => z.vor());
$('[data-be-alle-verwerfen]').addEventListener('click', () => {
  const n = z.offen().length;
  if (n && confirm(`${n} ${n === 1 ? 'Änderung' : 'Änderungen'} verwerfen? Das lässt sich mit „Rückgängig“ zurückholen, solange der Editor offen ist.`)) z.alleVerwerfen();
});

// Tipp beim ersten Mal
const TIPP = 'hornlab-bearbeiten-tipp';
try {
  if (!localStorage.getItem(TIPP)) $('[data-be-tipp]').hidden = false;
} catch {
  /* ohne Speicher kein Tipp */
}
$('[data-be-tipp-zu]').addEventListener('click', () => {
  $('[data-be-tipp]').hidden = true;
  try {
    localStorage.setItem(TIPP, '1');
  } catch {
    /* egal */
  }
});

function tasten(e: KeyboardEvent) {
  // Alt+Umschalt+Pfeil verschiebt den gewählten Abschnitt (wie Absätze in einem Textprogramm)
  if (e.altKey && e.shiftKey && /^Arrow(Up|Down|Left|Right)$/.test(e.key)) {
    e.preventDefault();
    bloecke?.verschieben(e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1);
    return;
  }
  const mod = e.ctrlKey || e.metaKey;
  // Entf löscht den gewählten Abschnitt, die Karte oder das Feld – nur, wenn gerade kein Text bearbeitet wird
  if (e.key === 'Delete' && !mod && !imText(e)) {
    e.preventDefault();
    bloecke?.loeschen();
    return;
  }
  if (!mod) return;
  const k = e.key.toLowerCase();
  if (k === 'd' && !imText(e)) {
    // Strg+D: duplizieren (statt Lesezeichen)
    e.preventDefault();
    bloecke?.duplizieren();
  } else if (k === 'z' && !e.shiftKey) {
    e.preventDefault();
    z.zurueck();
  } else if ((k === 'z' && e.shiftKey) || k === 'y') {
    e.preventDefault();
    z.vor();
  } else if (k === 's') {
    e.preventDefault();
    standZeigen(true);
  }
}
/** Steht der Cursor in einem Eingabefeld oder bearbeitbaren Text? */
function imText(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null;
  return !!el?.closest?.('input, textarea, select, [contenteditable="true"], [contenteditable=""]');
}
document.addEventListener('keydown', tasten);

// -----------------------------------------------------------------------------------------------------------------
// Stand: Zähler, Rückgängig, Hinweis „gesichert“

let standZeit = 0;
function standZeigen(betont = false) {
  const n = z.offen().length;
  const wartend = z.aenderungen.length - n;
  stand.textContent = n
    ? `${n} ${n === 1 ? 'Änderung' : 'Änderungen'} · im Browser gesichert${betont ? ', noch nicht veröffentlicht' : ''}`
    : wartend
      ? 'Veröffentlicht, die Website wird neu gebaut'
      : 'Noch keine Änderungen';
  for (const el of $$('[data-be-zahl]')) {
    el.textContent = String(n);
    el.hidden = !n;
  }
  $<HTMLButtonElement>('[data-be-rueckgaengig]').disabled = !z.kannZurueck();
  $<HTMLButtonElement>('[data-be-wiederholen]').disabled = !z.kannVor();
  clearTimeout(standZeit);
}

z.addEventListener('aenderung', (e) => {
  const { quelle, verlauf, datei } = (e as CustomEvent<{ quelle?: unknown; verlauf?: boolean; datei: string | null }>).detail;
  standZeigen();
  // Wiki-Liste verändert, Rückgängig, alles verworfen: Gruppen neu bauen; sonst nur Werte abgleichen
  const neu = verlauf || datei === null || (!quelle && (datei === WIKI || datei.includes('/lektionen/')));
  if (neu) {
    seiteZeichnen();
    if (teilAlle.children.length) alleZeichnen();
  } else {
    felderAktualisieren(teilSeite, z, quelle);
    felderAktualisieren(teilAlle, z, quelle);
  }
  if (!$('[data-be-teil="aenderungen"]').hidden) aenderungenZeichnen();
});
standZeigen();

// -----------------------------------------------------------------------------------------------------------------
// Veröffentlichen

const dialog = $<HTMLDialogElement>('[data-be-dialog]');
const dialogInhalt = $('[data-be-dialog-inhalt]');

function nachricht(): string {
  const orte = [...new Set(z.offen().map((a) => ortVon(z, a).split(' › ')[0]))];
  return `Website bearbeitet: ${orte.slice(0, 4).join(', ')}${orte.length > 4 ? ' …' : ''}`;
}

/** was mitgeht: Textdateien (mit Transkripten zum Herunterladen) und hochgeladene Dateien */
const ausgabe = () => ({ texte: textDateien(daten.dateien, z.offen(), daten.kopfzeilen), uploads: [...gebraucht(z, true)].sort() });

function dialogZeichnen(meldung?: { art: 'gut' | 'fehler' | 'info'; text: string; link?: string }) {
  const offen = z.offen();
  const aus = ausgabe();
  const dateien = [...aus.texte.map((d) => d.datei), ...aus.uploads];
  const token = schluesselLesen();
  const kopf = h('div', {},
    h('h2', { class: 'heading-3', id: 'be-dialog-titel', text: 'Änderungen veröffentlichen' }),
    h('p', { class: 'body-s be-dialog__klein', text: offen.length
      ? `${offen.length} ${offen.length === 1 ? 'Änderung' : 'Änderungen'} in ${dateien.length} ${dateien.length === 1 ? 'Datei' : 'Dateien'}: ${dateien.map((d) => d.replace(/^src\//, '')).join(', ')}`
      : 'Es gibt nichts Neues zu veröffentlichen.' }),
  );
  const meld = h('p', { class: 'be-dialog__meldung body-s', role: 'status', 'data-art': meldung?.art ?? 'info' }, meldung?.text ?? '');
  if (meldung?.link) meld.append(' ', h('a', { href: meldung.link, target: '_blank', rel: 'noopener', text: 'Änderung auf GitHub ansehen' }));

  const direkt = h('section', { class: 'be-dialog__weg' },
    h('h3', { class: 'heading-4', text: 'Direkt auf die Website' }),
    h('p', { class: 'body-s', text: 'Speichert alles in einem Schritt im Repository der Website. Sie baut sich dann neu und zeigt die Änderungen nach etwa zwei Minuten.' }),
  );
  const tokenFeld = h('input', { type: 'password', class: 'body-s', autocomplete: 'off', spellcheck: 'false', 'data-be-token': '', value: token });
  const merken = h('input', { type: 'checkbox', checked: true, 'data-be-token-merken': '' });
  if (!token) {
    direkt.append(
      h('label', {}, h('span', { class: 'label', text: 'Schlüssel für GitHub' }), tokenFeld),
      h('details', { class: 'body-s' },
        h('summary', { text: 'Wie bekomme ich den Schlüssel?' }),
        h('ol', {},
          h('li', {}, 'Bei GitHub anmelden und ', h('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener', text: 'einen neuen Schlüssel anlegen' }), ' (Fine-grained token).'),
          h('li', { text: `Unter „Repository access“ nur ${daten.ziel.repo} wählen.` }),
          h('li', { text: 'Unter „Permissions → Contents“ „Read and write“ wählen, dann „Generate token“.' }),
          h('li', { text: 'Den Schlüssel hier einfügen. Er bleibt nur in diesem Browser und geht nur an GitHub.' }),
        ),
      ),
      h('label', { class: 'be-merken body-s' }, merken, ' In diesem Browser merken'),
    );
  } else {
    direkt.append(
      h('p', { class: 'caption be-dialog__klein' }, 'Ein Schlüssel für GitHub ist in diesem Browser gemerkt. ',
        h('button', { type: 'button', class: 'be-mini', 'data-be-token-weg': '', text: 'Schlüssel vergessen' })),
    );
  }
  const notiz = h('input', { type: 'text', class: 'body-s', placeholder: nachricht(), 'data-be-notiz': '' });
  direkt.append(h('label', {}, h('span', { class: 'label', text: 'Was hast du geändert? (freiwillig)' }), notiz));
  const los = h('button', { type: 'button', class: 'hl-btn hl-btn--primary hl-btn--m', 'data-be-los': '', disabled: !offen.length }, h('span', { text: 'Jetzt veröffentlichen' }));
  direkt.append(h('div', { class: 'be-dialog__knoepfe' }, los));

  const dateienTeil = h('section', { class: 'be-dialog__weg' },
    h('h3', { class: 'heading-4', text: 'Oder als Dateien' }),
    h('p', { class: 'body-s', text: 'Die geänderten Dateien herunterladen und weitergeben. Sie ersetzen die gleichnamigen Dateien im Repository.' }),
    h('div', { class: 'be-dialog__knoepfe' },
      ...dateien.map((d) => h('button', { type: 'button', class: 'hl-btn hl-btn--secondary hl-btn--s', 'data-be-datei': d }, h('span', { text: `${d.split('/').pop()} herunterladen` }))),
    ),
    aus.uploads.length ? h('p', { class: 'caption be-dialog__klein', text: 'Videos und Bilder gehören nach public/videos/, alle anderen Dateien an ihren Ort unter src/ bzw. public/.' }) : null,
  );
  const zu = h('div', { class: 'be-dialog__knoepfe' }, h('button', { type: 'button', class: 'hl-btn hl-btn--quiet hl-btn--s', 'data-be-zu': '' }, h('span', { text: 'Schließen' })));
  dialogInhalt.replaceChildren(h('div', { class: 'be-dialog__inhalt' }, kopf, meld, offen.length ? direkt : null, offen.length ? dateienTeil : null, zu));

  los.addEventListener('click', async () => {
    const t = (tokenFeld.value || token).trim();
    if (!t) {
      tokenFeld.focus();
      dialogZeichnenMeldung('fehler', 'Bitte zuerst den Schlüssel für GitHub einfügen.');
      return;
    }
    los.setAttribute('disabled', '');
    dialogZeichnenMeldung('info', 'Wird veröffentlicht …');
    const zuSenden = z.offen();
    try {
      const mit = await Promise.all(aus.uploads.map(async (pfad) => ({ pfad, datei: (await uploads.holen(pfad))! })));
      const link = await veroeffentlichen(daten.ziel, t, zuSenden, notiz.value.trim() || nachricht(), {
        uploads: mit.filter((u) => u.datei),
        kopfzeilen: daten.kopfzeilen,
        fortschritt: (text) => dialogZeichnenMeldung('info', text),
      });
      if (!token && merken.checked) schluesselMerken(t);
      z.alsVeroeffentlichtMarkieren(zuSenden);
      dialogZeichnen({ art: 'gut', text: 'Veröffentlicht. Die Website zeigt die Änderungen in etwa zwei Minuten.', link });
    } catch (f) {
      los.removeAttribute('disabled');
      dialogZeichnenMeldung('fehler', fehlerText(f));
    }
  });
}
function dialogZeichnenMeldung(art: string, text: string) {
  const m = dialogInhalt.querySelector<HTMLElement>('.be-dialog__meldung');
  if (!m) return;
  m.dataset.art = art;
  m.textContent = text;
}
dialogInhalt.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const datei = t.closest<HTMLElement>('[data-be-datei]')?.dataset.beDatei;
  if (datei) {
    const text = ausgabe().texte.find((d) => d.datei === datei)?.text;
    if (text !== undefined) herunterladen(datei.split('/').pop()!, text);
    else uploads.holen(datei).then((b) => b && herunterladen(datei.split('/').pop()!, b));
  }
  if (t.closest('[data-be-zu]')) dialog.close();
  if (t.closest('[data-be-token-weg]')) {
    schluesselMerken('');
    dialogZeichnen();
  }
});
$('[data-be-veroeffentlichen]').addEventListener('click', () => {
  dialogZeichnen();
  dialog.showModal();
});
