/**
 * Stand des Editors: die Dateien, wie die Website sie beim Bauen kannte (original), und die Änderungen darauf.
 * Die Änderungen bleiben im Browser (localStorage „hornlab-bearbeiten“), bis sie veröffentlicht oder verworfen sind.
 * Rückgängig/Wiederholen merkt sich jeweils die ganze Liste der Änderungen (klein); schnelles Tippen am selben
 * Text ist ein Schritt. Mehrere Änderungen auf einmal (Video austauschen: Datei, Dauer …) sind mit stapel() ein Schritt.
 * Dateien, die es noch nicht gibt (neue Lektion, neues Transkript), meldet anmelden() an: Text '', Original null.
 */
import { NEU_ERLAUBT, gleich, holen, kopie, lesen, schluessel, setzen, unter, type Aenderung, type Pfad } from '../../lib/bearbeiten';

const SPEICHER = 'hornlab-bearbeiten';
/** so lange gilt weiteres Tippen am selben Text als derselbe Schritt */
const ZUSAMMEN_MS = 1200;

export type Ereignis = { datei: string | null; quelle?: unknown; verlauf?: boolean };

export class Zustand extends EventTarget {
  readonly roh: Record<string, string>;
  readonly original: Record<string, unknown>;
  daten: Record<string, unknown> = {};
  aenderungen: Aenderung[] = [];
  private zurueckListe: Aenderung[][] = [];
  private vorListe: Aenderung[][] = [];
  private letzter = { schluessel: '', zeit: 0 };
  private imStapel = false;

  constructor(roh: Record<string, string>) {
    super();
    this.roh = roh;
    this.original = Object.fromEntries(Object.entries(roh).map(([d, t]) => [d, lesen(d, t)]));
    this.laden();
  }

  /** Neue Datei anmelden (gibt es im Repository noch nicht) */
  anmelden(datei: string): void {
    if (datei in this.original) return;
    this.roh[datei] = '';
    this.original[datei] = null;
    this.daten[datei] = null;
  }
  /** gibt es die Datei erst im Editor? */
  istNeu(datei: string): boolean {
    return this.original[datei] === null && this.roh[datei] === '';
  }

  /** mehrere Änderungen als ein Schritt (ein Rückgängig) */
  stapel(fn: () => void): void {
    if (this.imStapel) return fn(); // schon in einem Schritt
    this.merken();
    this.imStapel = true;
    try {
      fn();
    } finally {
      this.imStapel = false;
      this.letzter = { schluessel: '', zeit: 0 };
      this.melden({ datei: null });
    }
  }

  /** Wert im aktuellen Stand (mit Änderungen) */
  wert(datei: string, pfad: Pfad): unknown {
    return holen(this.daten[datei], pfad);
  }
  /** Wert, wie er auf der Website steht */
  vorher(datei: string, pfad: Pfad): unknown {
    return holen(this.original[datei], pfad);
  }
  geaendert(datei: string, pfad: Pfad): boolean {
    return !gleich(this.wert(datei, pfad), this.vorher(datei, pfad));
  }
  /** Änderungen, die noch nicht veröffentlicht sind */
  offen(): Aenderung[] {
    return this.aenderungen.filter((a) => !a.veroeffentlicht);
  }

  /**
   * Wert setzen. `quelle` (Element/Feld, das tippt) bekommt das Ereignis mit, damit es sich nicht selbst neu schreibt.
   * Gleich dem Original → die Änderung fällt weg. Eine ganze Liste ersetzen → Änderungen darin gehen in ihr auf.
   */
  setze(datei: string, pfad: Pfad, wert: unknown, quelle?: unknown): void {
    const k = schluessel(datei, pfad);
    const jetzt = Date.now();
    if (!this.imStapel && !(this.letzter.schluessel === k && jetzt - this.letzter.zeit < ZUSAMMEN_MS)) this.merken();
    this.letzter = { schluessel: k, zeit: jetzt };
    // liegt die Stelle in einer schon ersetzten Liste (Wiki nach Hinzufügen/Löschen): dort mit ändern
    const oben = this.aenderungen.findIndex((a) => a.datei === datei && a.pfad.length < pfad.length && unter(pfad, a.pfad));
    if (oben >= 0) {
      const a = this.aenderungen[oben];
      const neu = setzen(kopie(a.wert), pfad.slice(a.pfad.length), wert);
      this.aenderungen = this.aenderungen.map((x, j) => (j === oben ? { datei, pfad: a.pfad, wert: neu } : x));
      if (gleich(neu, this.vorher(datei, a.pfad))) this.aenderungen = this.aenderungen.filter((_, j) => j !== oben);
      this.vorListe = [];
      this.neuBerechnen(datei);
      this.melden({ datei, quelle });
      return;
    }
    let liste = this.aenderungen.filter((a) => !(a.datei === datei && unter(a.pfad, pfad) && a.pfad.length > pfad.length));
    const i = liste.findIndex((a) => schluessel(a.datei, a.pfad) === k);
    const zurueck = gleich(wert, this.vorher(datei, pfad));
    if (zurueck) liste = liste.filter((_, j) => j !== i);
    else if (i >= 0) liste[i] = { datei, pfad, wert: kopie(wert) };
    else liste.push({ datei, pfad, wert: kopie(wert) });
    this.aenderungen = liste;
    this.vorListe = [];
    this.neuBerechnen(datei);
    this.melden({ datei, quelle });
  }

  zuruecksetzen(datei: string, pfad: Pfad): void {
    this.letzter = { schluessel: '', zeit: 0 };
    this.setze(datei, pfad, this.vorher(datei, pfad));
  }

  alleVerwerfen(): void {
    this.merken();
    this.aenderungen = [];
    this.neuBerechnen();
    this.melden({ datei: null });
  }

  kannZurueck() {
    return this.zurueckListe.length > 0;
  }
  kannVor() {
    return this.vorListe.length > 0;
  }
  zurueck(): void {
    const vorher = this.zurueckListe.pop();
    if (!vorher) return;
    this.vorListe.push(this.aenderungen);
    this.aenderungen = vorher;
    this.letzter = { schluessel: '', zeit: 0 };
    this.neuBerechnen();
    this.melden({ datei: null, verlauf: true });
  }
  vor(): void {
    const nachher = this.vorListe.pop();
    if (!nachher) return;
    this.zurueckListe.push(this.aenderungen);
    this.aenderungen = nachher;
    this.letzter = { schluessel: '', zeit: 0 };
    this.neuBerechnen();
    this.melden({ datei: null, verlauf: true });
  }

  /** nach dem Veröffentlichen: bleiben sichtbar, bis die neu gebaute Website sie selbst zeigt */
  alsVeroeffentlichtMarkieren(liste: Aenderung[]): void {
    const ks = new Set(liste.map((a) => schluessel(a.datei, a.pfad)));
    this.aenderungen = this.aenderungen.map((a) => (ks.has(schluessel(a.datei, a.pfad)) ? { ...a, veroeffentlicht: true } : a));
    this.speichern();
    this.melden({ datei: null });
  }

  private merken() {
    this.zurueckListe.push(this.aenderungen);
    if (this.zurueckListe.length > 200) this.zurueckListe.shift();
  }

  private neuBerechnen(nur?: string) {
    for (const datei of nur ? [nur] : Object.keys(this.original)) {
      let d = kopie(this.original[datei]);
      for (const a of this.aenderungen) if (a.datei === datei) d = setzen(d, a.pfad, a.wert);
      this.daten[datei] = d;
    }
  }

  private melden(e: Ereignis) {
    if (this.imStapel) return;
    this.speichern();
    this.dispatchEvent(new CustomEvent<Ereignis>('aenderung', { detail: e }));
  }

  private speichern() {
    try {
      if (this.aenderungen.length) localStorage.setItem(SPEICHER, JSON.stringify({ v: 1, aenderungen: this.aenderungen }));
      else localStorage.removeItem(SPEICHER);
    } catch {
      /* privater Modus: Änderungen gelten bis zum Schließen */
    }
  }

  /**
   * Gespeicherte Änderungen laden. Was die Website inzwischen selbst zeigt (veröffentlicht und neu gebaut), fällt
   * weg; ebenso Änderungen an Stellen, die es nicht mehr gibt.
   */
  private laden() {
    let liste: Aenderung[] = [];
    try {
      const s = JSON.parse(localStorage.getItem(SPEICHER) ?? 'null') as { aenderungen?: Aenderung[] } | null;
      liste = Array.isArray(s?.aenderungen) ? s.aenderungen : [];
    } catch {
      liste = [];
    }
    this.aenderungen = [];
    for (const a of liste) {
      if (!(a.datei in this.original) && typeof a.datei === 'string' && NEU_ERLAUBT.test(a.datei)) this.anmelden(a.datei);
      if (!(a.datei in this.original) || !Array.isArray(a.pfad)) continue;
      if (gleich(a.wert, this.vorher(a.datei, a.pfad))) continue;
      try {
        setzen(kopie(this.original[a.datei]), a.pfad, a.wert);
        this.aenderungen.push(a);
      } catch {
        /* Stelle gibt es nicht mehr */
      }
    }
    this.neuBerechnen();
  }
}
