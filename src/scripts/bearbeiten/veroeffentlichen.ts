/**
 * Änderungen aus dem Editor auf die Website bringen – ohne Anmeldesystem, zwei Wege:
 *
 * 1. Direkt: mit einem Schlüssel für GitHub (fine-grained Personal Access Token, nur dieses Repository,
 *    „Contents: Read and write“). Er bleibt nur in diesem Browser (localStorage) und geht nur an api.github.com.
 *    Alle geänderten Dateien landen in einem Commit auf dem Zweig der Website; der Workflow „Deploy“ baut sie neu
 *    (etwa zwei Minuten). Angewendet wird auf den neuesten Stand im Repository – was andere inzwischen geändert
 *    haben, bleibt erhalten.
 * 2. Als Dateien: die geänderten Dateien herunterladen und weitergeben.
 *
 * Zu jeder geänderten Untertitel-Datei (.vtt) geht das Transkript zum Herunterladen (.txt) mit; hochgeladene Videos
 * und Standbilder gehen als eigene Dateien mit (Git-Blobs, höchstens 100 MB je Datei).
 */
import { anwenden, folgeDatei, type Aenderung } from '../../lib/bearbeiten';
import type { Upload } from './dateien';

const SCHLUESSEL = 'hornlab-bearbeiten-github';
const API = 'https://api.github.com';

export interface Ziel {
  repo: string;
  zweig: string;
}

export const schluesselLesen = () => {
  try {
    return localStorage.getItem(SCHLUESSEL) ?? '';
  } catch {
    return '';
  }
};
export const schluesselMerken = (s: string) => {
  try {
    if (s) localStorage.setItem(SCHLUESSEL, s);
    else localStorage.removeItem(SCHLUESSEL);
  } catch {
    /* privater Modus */
  }
};

export const dateienVon = (liste: Aenderung[]) => [...new Set(liste.map((a) => a.datei))];

/** Neuer Text einer Datei aus dem Stand beim Bauen */
export const dateiText = (roh: Record<string, string>, datei: string, liste: Aenderung[]) => anwenden(datei, roh[datei] ?? '', liste);

/** Alle Textdateien, die sich ändern: die bearbeiteten und was aus ihnen folgt (Transkript zu Untertiteln) */
export function textDateien(roh: Record<string, string>, liste: Aenderung[], kopfzeilen: Record<string, string>): { datei: string; text: string }[] {
  const aus: { datei: string; text: string }[] = [];
  for (const datei of dateienVon(liste)) {
    const text = dateiText(roh, datei, liste);
    if (!text) continue;
    aus.push({ datei, text });
    const folge = folgeDatei(datei, text, kopfzeilen[datei.replace(/\.vtt$/, '.txt')]);
    if (folge) aus.push(folge);
  }
  return aus;
}

const TYP: Record<string, string> = { json: 'application/json', yaml: 'text/yaml', vtt: 'text/vtt', txt: 'text/plain' };
export function herunterladen(name: string, inhalt: string | Blob) {
  const blob = typeof inhalt === 'string' ? new Blob([inhalt], { type: TYP[name.split('.').pop()!] ?? 'text/plain' }) : inhalt;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export class GitHubFehler extends Error {
  constructor(public status: number, text: string) {
    super(text);
  }
}

/** Fehler in verständliche Sätze */
export function fehlerText(f: unknown): string {
  if (f instanceof GitHubFehler) {
    if (f.status === 401) return 'Der Schlüssel stimmt nicht oder ist abgelaufen. Leg bitte einen neuen an.';
    if (f.status === 403 || f.status === 404) return 'Der Schlüssel darf dieses Repository nicht ändern. Er braucht Zugriff auf das Repository und die Berechtigung „Contents: Read and write“.';
    if (f.status === 409 || f.status === 422) return 'Auf GitHub hat sich gerade etwas geändert. Bitte noch einmal veröffentlichen.';
    if (f.status === 413) return 'Eine Datei ist zu groß für GitHub (höchstens 100 MB). Bitte das Video kleiner speichern.';
    return `GitHub antwortet mit Fehler ${f.status}. Bitte später noch einmal versuchen.`;
  }
  return 'GitHub ist nicht erreichbar. Prüf die Internetverbindung und versuch es noch einmal.';
}

/**
 * Änderungen als ein Commit veröffentlichen. Gibt die Adresse des Commits zurück.
 * Ablauf (Git-Daten-API): Stand des Zweigs → Dateien lesen → Änderungen anwenden → Baum → Commit → Zweig vorrücken.
 */
/** Datei als Base64 (für Git-Blobs) */
const base64 = (b: Blob) =>
  new Promise<string>((ok, fehler) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] ?? '');
    r.onerror = () => fehler(r.error);
    r.readAsDataURL(b);
  });

export interface Extra {
  /** hochgeladene Dateien, auf die die Änderungen zeigen */
  uploads?: Upload[];
  /** erste Zeile der vorhandenen Transkripte (.txt), damit sie bleibt */
  kopfzeilen?: Record<string, string>;
  /** Fortschritt melden (große Videos dauern) */
  fortschritt?: (text: string) => void;
}

export async function veroeffentlichen(ziel: Ziel, token: string, liste: Aenderung[], nachricht: string, extra: Extra = {}): Promise<string> {
  const anfrage = async <T>(pfad: string, init: RequestInit = {}, roh = false): Promise<T> => {
    const r = await fetch(`${API}/repos/${ziel.repo}${pfad}`, {
      ...init,
      headers: {
        Accept: roh ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      cache: 'no-store',
    });
    if (!r.ok) throw new GitHubFehler(r.status, await r.text().catch(() => ''));
    return (roh ? r.text() : r.json()) as Promise<T>;
  };
  const ref = await anfrage<{ object: { sha: string } }>(`/git/ref/heads/${ziel.zweig}`);
  const basis = ref.object.sha;
  const commit = await anfrage<{ tree: { sha: string } }>(`/git/commits/${basis}`);
  const baum: { path: string; mode: string; type: string; content?: string; sha?: string }[] = [];
  for (const datei of dateienVon(liste)) {
    let aktuell = '';
    try {
      aktuell = await anfrage<string>(`/contents/${datei}?ref=${basis}`, {}, true);
    } catch (f) {
      // neue Datei (Lektion, Transkript): gibt es noch nicht
      if (!(f instanceof GitHubFehler && f.status === 404)) throw f;
    }
    const neu = anwenden(datei, aktuell, liste);
    if (!neu) continue;
    baum.push({ path: datei, mode: '100644', type: 'blob', content: neu });
    const folge = folgeDatei(datei, neu, extra.kopfzeilen?.[datei.replace(/\.vtt$/, '.txt')]);
    if (folge) baum.push({ path: folge.datei, mode: '100644', type: 'blob', content: folge.text });
  }
  for (const [i, u] of (extra.uploads ?? []).entries()) {
    extra.fortschritt?.(`Datei ${i + 1} von ${extra.uploads!.length} wird hochgeladen (${u.pfad.split('/').pop()}) …`);
    const blob = await anfrage<{ sha: string }>('/git/blobs', { method: 'POST', body: JSON.stringify({ content: await base64(u.datei), encoding: 'base64' }) });
    baum.push({ path: u.pfad, mode: '100644', type: 'blob', sha: blob.sha });
  }
  extra.fortschritt?.('Wird gespeichert …');
  const neuerBaum = await anfrage<{ sha: string }>('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: commit.tree.sha, tree: baum }) });
  const neu = await anfrage<{ sha: string; html_url: string }>('/git/commits', {
    method: 'POST',
    body: JSON.stringify({ message: nachricht, tree: neuerBaum.sha, parents: [basis] }),
  });
  await anfrage(`/git/refs/heads/${ziel.zweig}`, { method: 'PATCH', body: JSON.stringify({ sha: neu.sha }) });
  return neu.html_url;
}
