/**
 * Hochgeladene Dateien des Editors (Videos, Standbilder) bis zum Veröffentlichen: im Browser (IndexedDB
 * „hornlab-bearbeiten“, zu groß für localStorage), Schlüssel ist der Pfad im Repository (public/videos/01-1-2.webm).
 *
 * Eine Datei gilt nur, solange eine Änderung auf sie zeigt (Feld `video` oder `poster` einer Lektion). So wirken
 * Rückgängig und „Wie vorher“ auch auf Dateien: Was nicht mehr gebraucht wird, geht nicht mit und fällt beim nächsten
 * Öffnen weg (aufraeumen).
 */
import { UPLOAD_ERLAUBT } from '../../lib/bearbeiten';
import type { Zustand } from './zustand';

const DB = 'hornlab-bearbeiten';
const LAGER = 'dateien';

export interface Upload {
  pfad: string;
  datei: Blob;
}

let db: Promise<IDBDatabase | null> | null = null;
function oeffnen(): Promise<IDBDatabase | null> {
  db ??= new Promise((ok) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(LAGER);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    } catch {
      ok(null);
    }
  });
  return db;
}

/** auch ohne IndexedDB (privater Modus): dann gelten Dateien, bis der Editor zu ist */
const fluechtig = new Map<string, Blob>();
const urls = new Map<string, string>();

async function machen<T>(art: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const d = await oeffnen();
  if (!d) return undefined;
  return new Promise((ok) => {
    const r = fn(d.transaction(LAGER, art).objectStore(LAGER));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ok(undefined);
  });
}

export const uploads = {
  /** Pfade aller Dateien, die gerade im Browser liegen (für Namen und Vorschau gleich beim Start gelesen) */
  pfade: new Set<string>(),

  async laden(): Promise<void> {
    const schl = ((await machen('readonly', (s) => s.getAllKeys())) ?? []) as string[];
    for (const k of schl) this.pfade.add(String(k));
    for (const k of fluechtig.keys()) this.pfade.add(k);
  },

  async speichern(pfad: string, datei: Blob): Promise<void> {
    if (!UPLOAD_ERLAUBT.test(pfad)) throw new Error(`Pfad nicht erlaubt: ${pfad}`);
    fluechtig.set(pfad, datei);
    this.pfade.add(pfad);
    urls.set(pfad, URL.createObjectURL(datei));
    await machen('readwrite', (s) => s.put(datei, pfad));
  },

  async holen(pfad: string): Promise<Blob | undefined> {
    return fluechtig.get(pfad) ?? ((await machen('readonly', (s) => s.get(pfad))) as Blob | undefined);
  },

  /** Adresse zum Zeigen (Vorschau), solange der Editor offen ist */
  async url(pfad: string): Promise<string | undefined> {
    if (urls.has(pfad)) return urls.get(pfad);
    const b = await this.holen(pfad);
    if (!b) return undefined;
    const u = URL.createObjectURL(b);
    urls.set(pfad, u);
    return u;
  },
  /** schon geladene Adresse (ohne zu warten) */
  urlJetzt(pfad: string): string | undefined {
    return urls.get(pfad);
  },

  async weg(pfad: string): Promise<void> {
    fluechtig.delete(pfad);
    this.pfade.delete(pfad);
    const u = urls.get(pfad);
    if (u) URL.revokeObjectURL(u);
    urls.delete(pfad);
    await machen('readwrite', (s) => s.delete(pfad));
  },
};

/** Dateinamen, auf die Lektionen zeigen (`video`, `poster`) – als Pfad im Repository */
export function gebraucht(z: Zustand, nurOffen = false): Set<string> {
  const aus = new Set<string>();
  for (const a of nurOffen ? z.offen() : z.aenderungen) {
    if (!a.datei.includes('/lektionen/')) continue;
    const sammeln = (v: unknown, k?: string | number) => {
      if (typeof v === 'string' && (k === 'video' || k === 'poster')) aus.add(`public/videos/${v}`);
      else if (Array.isArray(v)) v.forEach((x, i) => sammeln(x, i));
      else if (v && typeof v === 'object') for (const [kk, x] of Object.entries(v)) sammeln(x, kk);
    };
    sammeln(a.wert, a.pfad[a.pfad.length - 1]);
  }
  return new Set([...aus].filter((p) => uploads.pfade.has(p)));
}

/** Dateien, auf die nichts mehr zeigt, aus dem Browser entfernen */
export async function aufraeumen(z: Zustand): Promise<void> {
  const brauch = gebraucht(z);
  for (const p of [...uploads.pfade]) if (!brauch.has(p)) await uploads.weg(p);
}
