/**
 * Website-Editor (/bearbeiten/): Regeln ohne Oberfläche – welche Dateien bearbeitbar sind, welche Felder Text sind,
 * wie Änderungen auf eine Datei angewendet werden. Läuft im Browser (Editor) und in Node (Tests).
 *
 * Eine Änderung ist { datei, pfad, wert }: „setze in dieser Datei an diesem Pfad diesen Wert“. Der Editor sammelt
 * sie in Reihenfolge; angewendet werden sie auf den Stand der Datei, den der Editor beim Bauen kannte (Entwurf,
 * Herunterladen) oder auf den neuesten Stand im Repository (Veröffentlichen). So geht nichts verloren, was andere
 * in der Zwischenzeit geändert haben. YAML behält Kommentare, Anführungszeichen und Reihenfolge (Paket „yaml“).
 */
import { parseDocument, isMap, isSeq, isScalar, type Document } from 'yaml';

export type Pfad = (string | number)[];
export type Sprache = 'de' | 'en';

export interface Aenderung {
  datei: string;
  pfad: Pfad;
  wert: unknown;
  /** schon an GitHub übergeben, die Website baut gerade */
  veroeffentlicht?: boolean;
}

/** Bearbeitbare Dateien: Pfad im Repository → Art */
export type Art = 'texte' | 'aufbau' | 'lektion' | 'wiki';
export const artVon = (datei: string): Art =>
  datei.endsWith('texte.json') ? 'texte' : datei.endsWith('aufbau.json') ? 'aufbau' : datei.includes('/lektionen/') ? 'lektion' : 'wiki';

/** Felder in Lektionen und Wiki, die Lesetext sind (mit englischer Fassung in <feld>_en) */
export const TEXTFELDER = ['titel', 'kurz', 'beschreibung', 'text', 'spuer', 'begriff'] as const;
export const istTextfeld = (k: string) => (TEXTFELDER as readonly string[]).includes(k.replace(/_en$/, ''));

/** Auswahlfelder (src/content.config.ts, src/lib/phasen.ts) */
export const AUSWAHL: Record<string, { wert: string; name: string }[]> = {
  phase: [
    { wert: 'understand', name: 'Understand (verstehen)' },
    { wert: 'explore', name: 'Explore (erkunden)' },
    { wert: 'train', name: 'Train (üben)' },
    { wert: 'apply', name: 'Apply (anwenden)' },
  ],
  status: [
    { wert: 'done', name: 'erledigt' },
    { wert: 'new', name: 'nächste Lektion' },
    { wert: 'open', name: 'frei' },
    { wert: 'locked', name: 'gesperrt' },
  ],
};
/** Formate technischer Felder: Muster und Hilfe */
export const FORMAT: Record<string, { muster: RegExp; hilfe: string }> = {
  nummer: { muster: /^\d{2}(\.\d)?$/, hilfe: 'zweistellig, bei Videos mit Unterpunkt: 01 oder 01.3' },
  dauer: { muster: /^\d{1,2}:\d{2}$/, hilfe: 'Minuten:Sekunden, z. B. 1:02' },
  datei: { muster: /^(\d{2}-\d)?$/, hilfe: 'Name der Videodatei in public/videos/, z. B. 01-2; leer = „Video folgt“' },
  id: { muster: /^[a-z0-9-]+$/, hilfe: 'Sprungmarke: Kleinbuchstaben, Ziffern, Bindestriche' },
};
/** Lesbare Namen der Felder */
export const FELDNAME: Record<string, string> = {
  titel: 'Titel', kurz: 'Kurzname (Lernpfad)', beschreibung: 'Beschreibung', text: 'Text', spuer: 'Spür-Moment',
  begriff: 'Begriff', nummer: 'Nummer', dauer: 'Dauer', datei: 'Videodatei', phase: 'Phase', status: 'Stand (Beispiel)',
  sichtbar: 'Auf der Website zeigen', siehe: 'Siehe auch', id: 'Sprungmarke', videos: 'Videos',
};

// ---------------------------------------------------------------------------------------------------------------
// Werte lesen und setzen (einfache Daten, nicht YAML-Knoten)

export const holen = (o: unknown, pfad: Pfad): unknown =>
  pfad.reduce<unknown>((a, k) => (a && typeof a === 'object' ? (a as Record<string | number, unknown>)[k] : undefined), o);

export const kopie = <T>(o: T): T => (o === undefined ? o : JSON.parse(JSON.stringify(o)));

export function setzen(o: unknown, pfad: Pfad, wert: unknown): unknown {
  if (!pfad.length) return kopie(wert);
  let a = o as Record<string | number, unknown>;
  for (const k of pfad.slice(0, -1)) a = a[k] as Record<string | number, unknown>;
  const letzter = pfad[pfad.length - 1];
  if (wert === undefined) delete a[letzter];
  else a[letzter] = kopie(wert);
  return o;
}

export const gleich = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export const schluessel = (datei: string, pfad: Pfad) => `${datei}|${JSON.stringify(pfad)}`;
/** liegt pfad in (oder auf) oben? */
export const unter = (pfad: Pfad, oben: Pfad) => oben.length <= pfad.length && oben.every((k, i) => pfad[i] === k);

// ---------------------------------------------------------------------------------------------------------------
// Dateien lesen und schreiben

export function lesen(datei: string, text: string): unknown {
  return datei.endsWith('.json') ? JSON.parse(text) : parseDocument(text).toJS();
}

const YAML_STIL = { lineWidth: 0, flowCollectionPadding: false, defaultStringType: 'QUOTE_DOUBLE', defaultKeyType: 'PLAIN' } as const;

/** Neuer Schlüssel „feld_en“ steht in YAML direkt hinter „feld“ (wie in den vorhandenen Dateien) */
function yamlSetzen(doc: Document, pfad: Pfad, wert: unknown) {
  if (!pfad.length) {
    const neu = doc.createNode(wert);
    doc.contents = neu as never;
    return;
  }
  const eltern = pfad.length > 1 ? doc.getIn(pfad.slice(0, -1), true) : doc.contents;
  const k = pfad[pfad.length - 1];
  if (wert === undefined) {
    doc.deleteIn(pfad);
    return;
  }
  if (isMap(eltern) && typeof k === 'string' && !eltern.has(k)) {
    const knoten = doc.createPair(k, wert);
    const basis = k.replace(/_en$/, '');
    const i = basis !== k ? eltern.items.findIndex((p) => isScalar(p.key) && p.key.value === basis) : -1;
    if (i >= 0) eltern.items.splice(i + 1, 0, knoten);
    else eltern.items.push(knoten);
    return;
  }
  // vorhandener Text: Knoten bleibt (Anführungszeichen, Kommentare), nur der Wert wechselt
  const alt = doc.getIn(pfad, true);
  if (isScalar(alt) && (typeof wert === 'string' || typeof wert === 'number' || typeof wert === 'boolean')) {
    alt.value = wert;
    return;
  }
  if (isSeq(eltern) || isMap(eltern)) doc.setIn(pfad, doc.createNode(wert));
}

/** Änderungen auf den Text einer Datei anwenden → neuer Text der Datei */
export function anwenden(datei: string, text: string, aenderungen: Aenderung[]): string {
  const meine = aenderungen.filter((a) => a.datei === datei);
  if (!meine.length) return text;
  if (datei.endsWith('.json')) {
    const daten = JSON.parse(text);
    for (const a of meine) setzen(daten, a.pfad, a.wert);
    return `${JSON.stringify(daten, null, 2)}\n`;
  }
  const doc = parseDocument(text);
  for (const a of meine) yamlSetzen(doc, a.pfad, a.wert);
  return doc.toString(YAML_STIL);
}

// ---------------------------------------------------------------------------------------------------------------
// Texte zum Bearbeiten auf der Seite

/** Ein Text, der auf der Seite stehen kann */
export interface Textstelle {
  datei: string;
  /** Pfad des Werts in dieser Sprache (dorthin wird geschrieben) */
  pfad: Pfad;
  sprache: Sprache;
  /** was die Website zeigt (Englisch leer → Deutsch) */
  anzeige: string;
  /** Wo: „Startseite › Hero › Titel“ */
  ort: string;
  /** Gruppe für die Seitenleiste: Seite/Abschnitt bei Texten, Eintrag bei Lektion und Wiki */
  gruppe: Pfad;
  /** texte.json: Seite (startseite, allgemein …); Lektion: Nummer; Wiki: „wiki“ */
  bereich: string;
}

const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ');
/** Lesbarer Name eines Schlüssels aus texte.json („cta_kurs“ → „Cta kurs“) */
export const schluesselName = (k: string) => FELDNAME[k] ?? gross(k);

type Dateien = Record<string, unknown>;

/** Alle Texte aller Dateien in einer Sprache */
export function textstellen(daten: Dateien, sprache: Sprache): Textstelle[] {
  const aus: Textstelle[] = [];
  for (const [datei, d] of Object.entries(daten)) {
    const art = artVon(datei);
    if (art === 'aufbau') continue; // Reihenfolge, kein Text
    if (art === 'texte') {
      for (const [seite, s] of Object.entries(d as Record<string, { titel?: string; abschnitte?: Record<string, { texte: Record<string, Record<Sprache, string>> }> }>)) {
        if (seite.startsWith('_') || !s.abschnitte) continue;
        for (const [ab, a] of Object.entries(s.abschnitte)) {
          for (const [k, e] of Object.entries(a.texte)) {
            const anzeige = (sprache === 'en' && e.en?.trim()) || e.de;
            aus.push({
              datei, pfad: [seite, 'abschnitte', ab, 'texte', k, sprache], sprache, anzeige,
              ort: `${s.titel ?? seite} › ${gross(ab)} › ${schluesselName(k)}`, gruppe: [seite, 'abschnitte', ab], bereich: seite,
            });
          }
        }
      }
      continue;
    }
    // Lektion (eine Datei) oder Wiki (Liste von Begriffen)
    const eintraege: { pfad: Pfad; e: Record<string, unknown>; name: string }[] =
      art === 'wiki'
        ? (d as Record<string, unknown>[]).map((e, i) => ({ pfad: [i], e, name: `Wiki › ${String(e.begriff)}` }))
        : [{ pfad: [], e: d as Record<string, unknown>, name: `Lektion ${String((d as Record<string, unknown>).nummer)}` }];
    const bereich = art === 'wiki' ? 'wiki' : String((d as Record<string, unknown>).nummer);
    const gehen = (e: Record<string, unknown>, pfad: Pfad, name: string, gruppe: Pfad) => {
      for (const [k, v] of Object.entries(e)) {
        if (typeof v === 'string' && istTextfeld(k) && !k.endsWith('_en')) {
          const en = e[`${k}_en`];
          const anzeige = sprache === 'en' && typeof en === 'string' && en.trim() ? en : v;
          aus.push({
            datei, pfad: [...pfad, sprache === 'en' ? `${k}_en` : k], sprache, anzeige,
            ort: `${name} › ${schluesselName(k)}`, gruppe, bereich,
          });
        } else if (Array.isArray(v)) {
          v.forEach((x, i) => {
            if (x && typeof x === 'object') {
              const nr = (x as Record<string, unknown>).nummer;
              gehen(x as Record<string, unknown>, [...pfad, k, i], `${name} › ${nr ? `Video ${String(nr)}` : `${schluesselName(k)} ${i + 1}`}`, gruppe);
            }
          });
        }
      }
    };
    for (const { pfad, e, name } of eintraege) gehen(e, pfad, name, pfad);
  }
  return aus;
}

/** Platzhalter in Texten: „Alle {n} Lektionen“ */
export const hatPlatzhalter = (s: string) => /\{\w+\}/.test(s);
/** Vorlage als Suchmuster: „Lektion {n}“ findet „Lektion 01“ */
export const muster = (vorlage: string) =>
  new RegExp(
    `^${vorlage.trim().split(/(\{\w+\})/).map((s, i) => (i % 2 ? '(.+?)' : s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*'))).join('')}$`,
  );
export const platzhalterNamen = (vorlage: string) => [...vorlage.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
export const fuellen = (vorlage: string, werte: Record<string, string>) => vorlage.replace(/\{(\w+)\}/g, (m, k: string) => werte[k] ?? m);

/**
 * Hinweise nach den Regeln der Marke (design/system/README.md, tests/marke.spec.ts): kein Ausrufezeichen, keine
 * Emojis, „hornlab“ klein und in einem Wort. Platzhalter müssen bleiben.
 */
export function hinweise(text: string, vorlage?: string): string[] {
  const h: string[] = [];
  if (/!/.test(text)) h.push('Ohne Ausrufezeichen schreiben');
  if (/\p{Emoji_Presentation}/u.test(text)) h.push('Ohne Emojis schreiben');
  if (/Horn ?Lab|HORNLAB|Hornlab|horn lab/.test(text)) h.push('Die Marke heißt immer „hornlab“: ein Wort, klein');
  if (vorlage) {
    const fehlt = platzhalterNamen(vorlage).filter((p) => !text.includes(`{${p}}`));
    if (fehlt.length) h.push(`Platzhalter fehlt: ${fehlt.map((p) => `{${p}}`).join(', ')} – dort setzt die Website den Wert ein`);
  }
  return h;
}
