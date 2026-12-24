/**
 * Laufende Übung: Runden des Tagesplans nacheinander, je Runde ein kurzer Vorlauf (Horn nehmen oder ablegen), dann die
 * Atmung als Treppe. Bedienung auch mit Tastatur und Blätterpedal (Bild-ab/-auf oder Pfeile), das Horn bleibt in der
 * Hand. Danach die Frage nach dem Gefühl und der Eintrag ins Protokoll. `#pause`: nur festhalten, dass etwas weh tut.
 */
import { planFuer, schonfrist, type Eintrag, type LektionPlan, type Runde } from '../../lib/ueben';
import { strichZeichnen } from './plan';
import { $, adresse, daten, fuellen, heute, imEditor, planVon, starten, wahlLesen } from './start';
import type { Speicher, Stand } from './speicher';

const t = daten.texte.ueben;
const a = daten.texte.abschluss;
/** Sekunden vor jeder Runde */
const VORLAUF = 5;
/** ab so vielen geübten Sekunden fragt „Beenden“ noch nach dem Gefühl */
const LOHNT = 60;
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;

const el = {
  uebung: $('[data-uebung]'), abschluss: $<HTMLFormElement>('[data-abschluss]'), titel: $('[data-titel]'), rest: $('[data-rest]'),
  wort: $('[data-wort]'), sekunden: $('[data-sekunden]'), kurve: $('[data-kurve]'), achse: $('[data-achse]'), hinweis: $('[data-hinweis]'),
  fortschritt: $('[data-fortschritt]'), pause: $('[data-pause]'), video: $<HTMLVideoElement>('[data-video]'), videoKnopf: $('[data-video-knopf]'),
};

void starten(({ speicher, stand }) => {
  const wahl = wahlLesen();
  const plan = planVon(wahl.lektion ?? stand.lektion);
  const abschluss = new Abschluss(speicher, stand, plan);
  if (location.hash === '#pause') return abschluss.zeigen(0, true);
  const runden = planFuer(plan, wahl, !!schonfrist(stand.eintraege, heute()));
  const lauf = new Lauf(plan, runden, (sekunden) => abschluss.zeigen(sekunden));
  if (!imEditor) lauf.an(true);
});

/* ---------- Treppe der Luftgeschwindigkeit ---------- */
const HOEHE = [225, 150, 40];
const RAND = 14;
const BREITE = 960 - 2 * RAND;

class Lauf {
  private nr = 0;
  /** Sekunden in der Runde, im Vorlauf negativ */
  private zeit = -VORLAUF;
  private geuebt = 0;
  private laeuft = false;
  private vorher = 0;
  private bild = 0;
  private sperre: WakeLockSentinel | null = null;

  constructor(private plan: LektionPlan, private runden: Runde[], private fertig: (sekunden: number) => void) {
    strichZeichnen(el.fortschritt, runden, plan.uebungen, true);
    el.pause.addEventListener('click', () => this.an(!this.laeuft));
    $('[data-von-vorn]').addEventListener('click', () => { this.zeit = -VORLAUF; this.zeichnen(); });
    $('[data-weiter]').addEventListener('click', () => this.weiter());
    el.videoKnopf.addEventListener('click', () => this.videoZeigen(!!el.video.hidden));
    $('[data-beenden]').addEventListener('click', (e) => { if (this.geuebt >= LOHNT && !el.uebung.hidden) { e.preventDefault(); this.schluss(); } });
    addEventListener('keydown', (e) => this.taste(e));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && this.laeuft) void this.wachBleiben(); });
    this.runde(0);
  }

  private get uebung() { return this.plan.uebungen[this.runden[this.nr].uebung]; }

  private runde(n: number) {
    this.nr = n;
    this.zeit = -VORLAUF;
    const u = this.uebung;
    el.titel.textContent = u.titel;
    el.hinweis.textContent = u.hinweis;
    el.achse.textContent = u.luft ? t.achse : '';
    $('[data-weiter-text]').textContent = n === this.runden.length - 1 ? t.fertig : t.weiter;
    el.fortschritt.setAttribute('aria-label', `${n + 1} / ${this.runden.length}`);
    this.videoZeigen(false);
    el.videoKnopf.hidden = !u.quellen.length;
    this.treppe();
    this.zeichnen();
  }

  private treppe() {
    const { takt } = this.uebung;
    const summe = takt.reduce((s, x) => s + x.sekunden, 0);
    let x = RAND, alles = '', ein = '', aus = '';
    takt.forEach((s, i) => {
      const y = HOEHE[s.stufe], von = i ? HOEHE[takt[i - 1].stufe] : y, bis = x + (s.sekunden / summe) * BREITE;
      alles += `${i ? '' : `M${x} ${y}`}V${y}H${bis}`;
      const stueck = `M${x} ${von}V${y}H${bis}`;
      if (s.stufe) aus += stueck; else ein += stueck;
      x = bis;
    });
    el.kurve.innerHTML = `<defs><clipPath id="lauf"><rect x="-40" y="-40" width="0" height="330"/></clipPath></defs><path class="k-grund" d="${alles}"/>`
      + `<g clip-path="url(#lauf)"><path class="k-ein" d="${ein}"/><path class="k-lauf" d="${aus}"/></g><path class="k-kopf" d=""/>`;
  }

  private zeichnen() {
    const { takt } = this.uebung;
    const ganz = this.runden[this.nr].minuten * 60;
    const summe = takt.reduce((s, x) => s + x.sekunden, 0);
    const vorlauf = this.zeit < 0;
    let rest = vorlauf ? 0 : this.zeit % summe, i = 0, weg = 0;
    while (rest >= takt[i].sekunden) { rest -= takt[i].sekunden; weg += takt[i].sekunden; i++; }
    const wort = vorlauf ? t.gleich : takt[i].wort;
    if (el.wort.textContent !== wort) el.wort.textContent = wort;
    el.sekunden.textContent = String(Math.ceil(vorlauf ? -this.zeit : takt[i].sekunden - rest));
    const uebrig = Math.ceil(ganz - Math.max(0, this.zeit));
    el.rest.textContent = fuellen(t.noch, { zeit: `${Math.floor(uebrig / 60)}:${String(uebrig % 60).padStart(2, '0')}` });
    // „Bewegung reduzieren“: die Treppe springt Stufe für Stufe, statt zu gleiten
    const x = RAND + ((vorlauf ? 0 : weg + (ruhig ? takt[i].sekunden : rest)) / summe) * BREITE;
    $('#lauf rect').setAttribute('width', String(vorlauf ? 0 : 40 + x));
    $('.k-kopf', el.kurve).setAttribute('d', `M${x} ${HOEHE[takt[i].stufe]}h.01`);
    el.fortschritt.querySelectorAll<HTMLElement>('i').forEach((b, k) => {
      b.style.width = k < this.nr ? '100%' : k > this.nr ? '0' : `${Math.min(100, (Math.max(0, this.zeit) / ganz) * 100)}%`;
    });
  }

  private schritt = (jetzt: number) => {
    if (!this.laeuft) return;
    // höchstens 0,2 s je Bild: war die Seite im Hintergrund, geht es da weiter, wo sie aufgehört hat
    const d = Math.min(0.2, (jetzt - this.vorher) / 1000);
    this.vorher = jetzt;
    if (this.zeit >= 0) this.geuebt += d;
    this.zeit += d;
    if (this.zeit >= this.runden[this.nr].minuten * 60) return this.weiter();
    this.zeichnen();
    this.bild = requestAnimationFrame(this.schritt);
  };

  an(ja: boolean) {
    cancelAnimationFrame(this.bild);
    this.laeuft = ja;
    el.pause.dataset.laeuft = String(ja);
    if (ja) {
      el.video.pause();
      this.vorher = performance.now();
      this.bild = requestAnimationFrame(this.schritt);
      void this.wachBleiben();
    } else {
      void this.sperre?.release().catch(() => {});
      this.sperre = null;
    }
  }

  private weiter() {
    if (this.nr === this.runden.length - 1) return this.schluss();
    this.runde(this.nr + 1);
    this.an(true);
  }
  private zurueck() {
    this.runde(this.zeit > 3 || !this.nr ? this.nr : this.nr - 1);
    this.an(true);
  }
  private schluss() {
    this.an(false);
    this.videoZeigen(false);
    el.fortschritt.querySelectorAll<HTMLElement>('i').forEach((b, k) => { if (k < this.nr) b.style.width = '100%'; });
    this.fertig(this.geuebt);
  }

  /** Video der Übung: hält die Übung an, startet nicht von selbst */
  private videoZeigen(ja: boolean) {
    const v = el.video;
    v.pause();
    v.hidden = !ja;
    el.videoKnopf.setAttribute('aria-pressed', String(ja));
    if (!ja) return;
    this.an(false);
    const u = this.uebung;
    if (v.dataset.nummer !== u.video) {
      v.dataset.nummer = u.video;
      v.poster = u.poster ?? '';
      v.setAttribute('aria-label', u.titel);
      v.replaceChildren(
        ...u.quellen.map((q) => Object.assign(document.createElement('source'), q)),
        ...(u.untertitel ? [Object.assign(document.createElement('track'), { kind: 'captions', src: u.untertitel, srclang: daten.lang, default: true })] : []),
      );
      v.load();
    }
  }

  private taste(e: KeyboardEvent) {
    if (el.uebung.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    const ziel = e.target as HTMLElement;
    if (ziel.closest('video')) return;
    if (e.key === 'PageDown' || e.key === 'ArrowRight') this.weiter();
    else if (e.key === 'PageUp' || e.key === 'ArrowLeft') this.zurueck();
    else if (e.key === ' ' && !ziel.closest('button, a')) this.an(!this.laeuft);
    else return;
    e.preventDefault();
  }

  /** Bildschirm bleibt beim Üben an, wo der Browser das kann */
  private async wachBleiben() {
    try {
      const s = await navigator.wakeLock?.request('screen');
      if (!s) return;
      if (this.laeuft) this.sperre = s; else await s.release();
    } catch { /* nicht erlaubt (z. B. Stromsparmodus): dann eben nicht */ }
  }
}

/* ---------- Danach: Gefühl, Notiz, Schmerz ---------- */
class Abschluss {
  private readonly id = crypto.randomUUID();
  private minuten = 0;
  private nurPause = false;

  constructor(private speicher: Speicher, private stand: Stand, private plan: LektionPlan) {
    const f = el.abschluss;
    $('#frage').textContent = plan.frage;
    f.querySelectorAll('[data-antwort]').forEach((s, i) => { s.textContent = plan.antworten[i]; });
    $<HTMLTextAreaElement>('[name=notiz]', f).placeholder = plan.beispiel;
    const schmerz = $<HTMLInputElement>('[name=schmerz]', f);
    schmerz.addEventListener('change', () => { $('[data-warnung]').hidden = !schmerz.checked; });
    f.addEventListener('submit', (e) => { e.preventDefault(); void this.speichern(); });
  }

  zeigen(sekunden: number, nurPause = false) {
    this.minuten = Math.round(sekunden / 60);
    this.nurPause = nurPause;
    const f = el.abschluss;
    el.uebung.hidden = true;
    el.rest.hidden = true;
    f.hidden = false;
    $('[data-ueben]').classList.add('ist-abschluss');
    el.titel.textContent = nurPause ? a.pause_titel : this.plan.frage;
    if (nurPause) {
      el.fortschritt.style.visibility = 'hidden';
      $('[data-gefuehl]').hidden = $('[data-schmerz]').hidden = true;
      f.querySelectorAll<HTMLInputElement>('[name=gefuehl]').forEach((r) => { r.required = false; });
      $<HTMLInputElement>('[name=schmerz]', f).checked = true;
      $('[data-warnung]').hidden = false;
      $<HTMLTextAreaElement>('[name=notiz]', f).placeholder = a.beispiel_schmerz;
    }
    if (!this.stand.eingewilligt) {
      $('[data-einwilligung]').hidden = false;
      $<HTMLInputElement>('[name=einwilligung]', f).required = true;
    }
    scrollTo(0, 0);
    el.titel.focus({ preventScroll: true });
  }

  private async speichern() {
    const f = new FormData(el.abschluss);
    const gefuehl = f.get('gefuehl');
    const eintrag: Eintrag = {
      // eine id je Durchgang: ein zweiter Versuch legt den Eintrag nicht doppelt an
      id: this.id, tag: heute(), lektion: this.plan.lektion, minuten: this.minuten,
      gefuehl: gefuehl === null ? null : (Number(gefuehl) as 0 | 1 | 2),
      notiz: String(f.get('notiz') ?? '').trim(),
      schmerz: f.has('schmerz'), ansatz: this.nurPause ? 'weh' : wahlLesen().ansatz,
    };
    const knopf = $<HTMLButtonElement>('[data-speichern]');
    knopf.disabled = true;
    $('[data-fehler]').hidden = true;
    try {
      if (!this.stand.eingewilligt) { await this.speicher.einwilligen(); this.stand.eingewilligt = true; }
      await this.speicher.speichern([eintrag]);
      // ersetzen: „Zurück“ führt zu Heute, nicht noch einmal in die beendete Übung
      location.replace(`${adresse('protokoll')}#neu-${this.id}`);
    } catch (e) {
      console.error(e);
      $('[data-fehler]').hidden = false;
      knopf.disabled = false;
    }
  }
}
