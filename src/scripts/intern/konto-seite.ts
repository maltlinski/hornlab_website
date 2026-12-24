/** Konto: Sicherung herunterladen und einlesen, Einträge oder Konto löschen, abmelden. */
import { eintragLesen, sicherungText } from '../../lib/ueben';
import { $, adresse, daten, fuellen, heute, starten } from './start';

const t = daten.texte.konto;

void starten(({ speicher }) => {
  const meldung = $('[data-meldung]');
  /** Aktion mit Rückmeldung; ein Fehler steht verständlich da, das Original in der Konsole */
  const mit = (aktion: () => Promise<string | void>) => async () => {
    meldung.textContent = '';
    try { meldung.textContent = (await aktion()) ?? ''; } catch (e) { console.error(e); meldung.textContent = t.fehler; }
  };

  if (speicher.art === 'konto') {
    $('[data-email]').textContent = speicher.email ?? '';
    $('[data-abmelden]').addEventListener('click', mit(async () => { await speicher.abmelden(); location.assign(adresse('anmelden')); }));
  }

  $('[data-herunterladen]').addEventListener('click', mit(async () => {
    const { eintraege } = await speicher.laden();
    const url = URL.createObjectURL(new Blob([sicherungText(eintraege)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `hornlab-protokoll-${heute()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }));

  const datei = $<HTMLInputElement>('[data-datei]');
  $('[data-einlesen]').addEventListener('click', () => datei.click());
  datei.addEventListener('change', mit(async () => {
    const f = datei.files?.[0];
    datei.value = '';
    if (!f) return;
    let roh: unknown;
    try { roh = (JSON.parse(await f.text()) as { eintraege?: unknown } | null)?.eintraege; } catch { /* kein JSON */ }
    if (!Array.isArray(roh)) return t.nicht_lesbar;
    const eintraege = roh.map(eintragLesen).filter((e) => e !== null);
    // im Konto liegen Gesundheitsdaten: ohne Einwilligung nimmt die Datenbank nichts an, also vorher fragen
    if (eintraege.length && !(await speicher.laden()).eingewilligt) {
      if (!(await fragen(daten.texte.abschluss.einwilligung, t.ja_einlesen))) return;
      await speicher.einwilligen();
    }
    return fuellen(t.eingelesen, { n: await speicher.speichern(eintraege) });
  }));

  for (const knopf of document.querySelectorAll<HTMLElement>('[data-loeschen]')) {
    const ganz = knopf.dataset.loeschen === 'konto';
    knopf.addEventListener('click', mit(async () => {
      if (!(await fragen(ganz ? t.sicher_konto : t.sicher_eintraege, t.ja_loeschen))) return;
      if (ganz) { await speicher.kontoLoeschen(); return location.assign(adresse('anmelden')); }
      await speicher.allesLoeschen();
      return t.erledigt;
    }));
  }
});

/** Rückfrage in einem Fenster; Esc und „Abbrechen“ heißen nein */
function fragen(text: string, ja: string): Promise<boolean> {
  const frage = $<HTMLDialogElement>('[data-frage]');
  $('[data-frage-text]').textContent = text;
  const knopf = $('[data-frage-ja]');
  $('span', knopf).textContent = ja;
  knopf.classList.toggle('rot', ja === t.ja_loeschen);
  frage.returnValue = '';
  frage.showModal();
  return new Promise((fertig) => { frage.onclose = () => fertig(frage.returnValue === 'ja'); });
}
