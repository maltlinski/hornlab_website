/** Anmelden: Adresse, dann Code aus der E-Mail. Ohne Konten (src/settings/konto.ts) steht nur ein Hinweis da. */
import { $, adresse, daten, imEditor, zeigen } from './start';

const t = daten.texte.anmelden;

async function los() {
  if (!daten.kontoAktiv) return;
  const { codePruefen, codeSchicken, kontoSpeicher } = await import('./konto');
  if (!imEditor && (await kontoSpeicher())) return location.replace(adresse('intern'));

  const form = $<HTMLFormElement>('[data-anmelden]');
  const email = $<HTMLInputElement>('[name=email]', form);
  const code = $<HTMLInputElement>('[name=code]', form);
  const knopf = $<HTMLButtonElement>('[data-knopf]');
  const fehler = $('[data-fehler]');
  let schritt: 'email' | 'code' = 'email';
  const zu = (s: typeof schritt) => {
    schritt = s;
    const c = s === 'code';
    email.readOnly = c;
    code.required = c;
    code.value = '';
    $('[data-geschickt]').hidden = $('[data-code-feld]').hidden = $('[data-andere]').hidden = !c;
    $('span', knopf).textContent = c ? t.anmelden : t.schicken;
    (c ? code : email).focus();
  };
  $('[data-andere]').addEventListener('click', () => { fehler.hidden = true; zu('email'); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    knopf.disabled = true;
    fehler.hidden = true;
    try {
      if (schritt === 'email') { await codeSchicken(email.value.trim()); zu('code'); }
      else { await codePruefen(email.value.trim(), code.value.replace(/\s/g, '')); return location.replace(adresse('intern')); }
    } catch (f) {
      console.error(f);
      const status = (f as { status?: number }).status;
      fehler.textContent = status === 429 ? t.zu_oft : schritt === 'code' && status && status < 500 ? t.code_falsch : t.fehler;
      fehler.hidden = false;
    }
    knopf.disabled = false;
  });
}
los().catch((e) => { console.error(e); if (daten.kontoAktiv) { $('[data-fehler]').textContent = t.fehler; $('[data-fehler]').hidden = false; } }).finally(zeigen);
