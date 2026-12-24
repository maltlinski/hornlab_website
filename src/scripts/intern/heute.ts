/** Heute: Plan aus Ansatz, Zeit, Lektion und Dienst; Schonfrist nach Schmerz; zuletzt Notiertes, zwei Wochen. */
import { planFuer, schonfrist, uebungenVon, type Ansatz, type Zeit } from '../../lib/ueben';
import { strichZeichnen, uebungenZeichnen } from './plan';
import { $, adresse, daten, datumKurz, datumLang, fuellen, heute, pfadZeigen, planVon, starten, tageZeigen, wahlLesen, wahlMerken } from './start';

const t = daten.texte.heute;

void starten(({ speicher, stand }) => {
  const tag = heute();
  const frist = schonfrist(stand.eintraege, tag);
  const vonHeute = stand.eintraege.filter((e) => e.tag === tag);
  const schmerzHeute = vonHeute.some((e) => e.schmerz);
  const wahl = wahlLesen();
  // wer heute schon Schmerz notiert hat, bekommt eine Pause vorgeschlagen, kann aber umstellen
  if (schmerzHeute && wahl.ansatz === 'frisch') wahl.ansatz = 'weh';
  let plan = planVon(wahl.lektion ?? stand.lektion);

  const form = $<HTMLFormElement>('[data-wahl]');
  const setzen = (name: string, wert: string) => { const el = form.querySelector<HTMLInputElement>(`[name=${name}][value="${wert}"]`); if (el) el.checked = true; };
  setzen('ansatz', wahl.ansatz); setzen('zeit', String(wahl.zeit)); setzen('lektion', plan.lektion);
  $<HTMLInputElement>('[name=dienst]', form).checked = wahl.dienst;

  function zeichnen() {
    const weh = wahl.ansatz === 'weh';
    const runden = planFuer(plan, wahl, !!frist);
    $('[data-titel]').textContent = weh ? t.pause_titel : fuellen(t.titel, { uebungen: uebungenVon(runden).length, minuten: wahl.zeit });
    strichZeichnen($('[data-strich]'), runden, plan.uebungen);
    uebungenZeichnen($('[data-uebungen]'), runden, plan.uebungen, t);
    $('[data-plan]').hidden = weh;
    $('[data-pause]').hidden = !weh;
    form.querySelectorAll<HTMLElement>('[data-nur-ueben]').forEach((el) => { el.hidden = weh || (!!frist && el.matches('[data-dienst]')); });
    const los = $<HTMLAnchorElement>('[data-los]');
    $('[data-los-text]').textContent = !weh ? t.beginnen : schmerzHeute ? t.ansehen : t.festhalten;
    $('[data-los-icon]').hidden = weh;
    los.href = !weh ? adresse('ueben') : schmerzHeute ? adresse('protokoll') : `${adresse('ueben')}#pause`;
    const hinweis = $('[data-schonen]');
    hinweis.hidden = weh || !frist;
    if (frist) hinweis.textContent = fuellen(t.schonen, { am: datumKurz(frist.am), bis: datumKurz(frist.bis) });
  }
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('change', (e) => {
    const f = new FormData(form);
    const el = e.target as HTMLInputElement;
    wahl.ansatz = f.get('ansatz') as Ansatz;
    // müde: kürzer vorschlagen, die Zeit bleibt änderbar
    if (el.name === 'ansatz' && el.value === 'muede') setzen('zeit', '5');
    wahl.zeit = Number(new FormData(form).get('zeit')) as Zeit;
    wahl.dienst = f.has('dienst');
    if (el.name === 'lektion') {
      plan = planVon(el.value);
      wahl.lektion = plan.lektion;
      pfadZeigen(plan.lektion);
      // scheitert das (keine Verbindung), gilt die Wahl trotzdem für heute
      speicher.lektionMerken(plan.lektion).catch(console.error);
    }
    wahlMerken(wahl);
    zeichnen();
  });

  const geuebt = vonHeute.reduce((a, e) => a + e.minuten, 0);
  $('[data-datum]').textContent = [datumLang(tag), geuebt && fuellen(t.schon_geuebt, { minuten: geuebt })].filter(Boolean).join(' · ');

  const letzte = stand.eintraege.find((e) => e.notiz);
  if (letzte) {
    const p = daten.plaene.find((x) => x.lektion === letzte.lektion);
    $('[data-zuletzt]').textContent = daten.lang === 'en' ? `“${letzte.notiz}”` : `„${letzte.notiz}“`;
    $('[data-zuletzt-dazu]').textContent = [datumLang(letzte.tag), letzte.gefuehl !== null && p?.antworten[2 - letzte.gefuehl]].filter(Boolean).join(' · ');
  }
  $('[data-zuletzt]').hidden = $('[data-zuletzt-dazu]').hidden = !letzte;
  $('[data-zuletzt-leer]').hidden = !!letzte;

  tageZeigen(stand.eintraege);
  zeichnen();
});
