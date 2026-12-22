/**
 * Wo Protokoll und Lernstand liegen. Zwei Fassungen mit denselben Funktionen:
 * - Browser (diese Datei): ohne Anmeldung, localStorage „hornlab-uebungsraum“
 * - Konto (konto.ts): Supabase, sobald src/settings/konto.ts Zugangsdaten hat
 * Alle Funktionen werfen bei einem Fehler; die Seiten zeigen dann eine Meldung und behalten die Eingaben.
 */
import { eintragLesen, sortiert, type Eintrag } from '../../lib/ueben';

export interface Stand {
  eintraege: Eintrag[];
  /** Lektion, aus der die Person gerade übt; null: noch nichts gewählt */
  lektion: string | null;
  /** darf gespeichert werden? Im Konto erst nach der Einwilligung (Gesundheitsdaten) */
  eingewilligt: boolean;
}
export interface Speicher {
  readonly art: 'browser' | 'konto';
  readonly email: string | null;
  laden(): Promise<Stand>;
  lektionMerken(lektion: string): Promise<void>;
  einwilligen(): Promise<void>;
  /** neue Einträge; schon vorhandene (gleiche id) bleiben, wie sie sind. Gibt zurück, wie viele neu sind */
  speichern(neue: Eintrag[]): Promise<number>;
  loeschen(id: string): Promise<void>;
  /** alle Einträge weg, im Konto auch die Einwilligung */
  allesLoeschen(): Promise<void>;
  abmelden(): Promise<void>;
  kontoLoeschen(): Promise<void>;
}

const ORT = 'hornlab-uebungsraum';

export class BrowserSpeicher implements Speicher {
  readonly art = 'browser';
  readonly email = null;

  private lesen(): Stand {
    let roh: { eintraege?: unknown[]; lektion?: unknown } = {};
    try { roh = JSON.parse(localStorage.getItem(ORT) ?? '{}') ?? {}; } catch { /* unlesbar oder gesperrt: leer anfangen */ }
    return {
      eintraege: sortiert((Array.isArray(roh.eintraege) ? roh.eintraege : []).map(eintragLesen).filter((e) => e !== null)),
      lektion: typeof roh.lektion === 'string' ? roh.lektion : null,
      eingewilligt: true,
    };
  }
  private schreiben({ eintraege, lektion }: Stand) {
    localStorage.setItem(ORT, JSON.stringify({ v: 1, lektion, eintraege }));
  }

  async laden() { return this.lesen(); }
  async lektionMerken(lektion: string) { this.schreiben({ ...this.lesen(), lektion }); }
  async einwilligen() { /* nichts verlässt den Browser */ }
  async speichern(neue: Eintrag[]) {
    const s = this.lesen();
    const da = new Set(s.eintraege.map((e) => e.id));
    const dazu = neue.filter((e) => !da.has(e.id));
    this.schreiben({ ...s, eintraege: sortiert([...dazu, ...s.eintraege]) });
    return dazu.length;
  }
  async loeschen(id: string) {
    const s = this.lesen();
    this.schreiben({ ...s, eintraege: s.eintraege.filter((e) => e.id !== id) });
  }
  async allesLoeschen() { localStorage.removeItem(ORT); }
  async abmelden() { /* keine Anmeldung */ }
  async kontoLoeschen() { await this.allesLoeschen(); }
}
