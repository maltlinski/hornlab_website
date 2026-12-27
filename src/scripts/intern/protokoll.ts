/** Protokoll: Einträge als Liste, Löschen mit Rückgängig, zwei Wochen als Striche. */
import { sortiert, type Eintrag } from '../../lib/ueben';
import { rufeHorni } from '../horni-ruf';
import { $, daten, datumListe, fuellen, starten, tageZeigen } from './start';

const t = daten.texte.protokoll;
const STUFE = 30;

const h = <K extends keyof HTMLElementTagNameMap>(name: K, klasse = '', ...kinder: (Node | string)[]) => {
  const e = document.createElement(name);
  if (klasse) e.className = klasse;
  e.append(...kinder);
  return e;
};

void starten(({ speicher, stand }) => {
  let eintraege = stand.eintraege;
  let anzahl = STUFE;
  const liste = $('[data-eintraege]');
  const meldung = $('[data-meldung]');
  const aeltere = $('[data-aeltere]');
  const neu = location.hash.startsWith('#neu-') ? location.hash.slice(5) : '';

  function zeile(e: Eintrag) {
    const plan = daten.plaene.find((p) => p.lektion === e.lektion);
    const titel = e.gefuehl === null || !plan ? t.pause : plan.antworten[2 - e.gefuehl];
    const dazu = [e.schmerz && t.schmerz, e.ansatz === 'muede' && t.muede].filter((x) => typeof x === 'string');
    const zeit = h('time', '', datumListe(e.tag));
    zeit.dateTime = e.tag;
    const text = h('div', 'eintrag__text', h('p', '', titel));
    if (e.notiz) text.append(h('small', '', e.notiz));
    const bogen = h('i', e.gefuehl === null ? '' : `dicht dicht--${e.gefuehl + 1}`);
    bogen.ariaHidden = 'true';
    const weg = h('button', 'hl-btn hl-btn--quiet hl-btn--s', h('span', '', t.loeschen));
    weg.type = 'button';
    weg.setAttribute('aria-label', `${t.loeschen}: ${datumListe(e.tag)}, ${titel}`);
    weg.addEventListener('click', () => void loeschen(e));
    const li = h('li', e.id === neu ? 'neu' : '', zeit, h('span', 'dauer', e.minuten ? fuellen(daten.texte.heute.min, { n: e.minuten }) : ''), text, bogen,
      h('span', e.schmerz ? 'dazu dazu--weh' : 'dazu', dazu.join(', ')), weg);
    li.dataset.id = e.id;
    return li;
  }
  function zeichnen() {
    liste.replaceChildren(...eintraege.slice(0, anzahl).map(zeile));
    $('[data-leer]').hidden = eintraege.length > 0;
    aeltere.hidden = eintraege.length <= anzahl;
    tageZeigen(eintraege);
  }
  async function loeschen(e: Eintrag) {
    try {
      await speicher.loeschen(e.id);
      eintraege = eintraege.filter((x) => x.id !== e.id);
      zeichnen();
      const zurueck = h('button', 'hl-btn hl-btn--secondary hl-btn--s', h('span', '', t.zuruecknehmen));
      zurueck.type = 'button';
      zurueck.addEventListener('click', async () => {
        try {
          await speicher.speichern([e]);
          eintraege = sortiert([e, ...eintraege]);
          zeichnen();
          meldung.replaceChildren();
          liste.querySelector<HTMLElement>(`[data-id="${e.id}"] button`)?.focus();
        } catch (f) { console.error(f); meldung.replaceChildren(t.fehler); }
      });
      meldung.replaceChildren(h('span', '', t.geloescht), zurueck);
      zurueck.focus();
    } catch (f) { console.error(f); meldung.replaceChildren(t.fehler); }
  }
  aeltere.addEventListener('click', () => { anzahl += STUFE; zeichnen(); liste.children[anzahl - STUFE]?.querySelector('button')?.focus(); });
  zeichnen();
  // frisch gespeicherte Übung: Horni freut sich mit, aber nicht über einen Eintrag mit Schmerz
  if (eintraege.some((e) => e.id === neu && e.minuten && !e.schmerz)) rufeHorni('geschafft');
  if (neu) history.replaceState(null, '', location.pathname);
});
