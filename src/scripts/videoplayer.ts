/**
 * Videoplayer mit mitlaufendem Transkript (src/components/ui/VideoPlayer.astro).
 * - eigene Leiste statt der Browser-Steuerung (ohne Skript bleibt <video controls>)
 * - laufende Zeile im Transkript markiert (aria-current) und im Blick gehalten; scrollt man selbst im Transkript,
 *   hält es 4 s still. Klick auf eine Zeile springt an die Stelle und spielt ab.
 * - Untertitel über dem Bild aus derselben Zeile; Sprache, Tempo, Untertitel, Transkript und Ton umschaltbar.
 *   Tempo, Untertitel und Transkript merkt sich der Browser (localStorage „hornlab-player“).
 * - Tasten, wenn der Player den Fokus hat: Leertaste/K abspielen, ←/→ 5 s, F Vollbild, C Untertitel, M Ton.
 * - Es läuft immer nur ein Video; nichts startet von selbst.
 * - Ereignis „vp-zeilen“ am Player: Transkript-Zeilen neu einlesen (der Website-Editor setzt sie neu).
 */
import { motionOk } from './bewegung';

const SPEICHER = 'hornlab-player';
interface Vorlieben { tempo: number; ut: boolean; transkript: boolean }

function vorliebenLesen(): Vorlieben {
  const standard = { tempo: 1, ut: true, transkript: true };
  try { return { ...standard, ...JSON.parse(localStorage.getItem(SPEICHER) || '{}') }; } catch { return standard; }
}
function vorliebenMerken(v: Vorlieben) {
  try { localStorage.setItem(SPEICHER, JSON.stringify(v)); } catch { /* privat: dann eben nicht */ }
}
const zeitText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function initVideoplayer() {
  document.querySelectorAll<HTMLElement>('[data-videoplayer]:not([data-vp-fertig])').forEach(einrichten);
}

function einrichten(vp: HTMLElement) {
  vp.dataset.vpFertig = '';
  const $ = <T extends Element>(s: string) => vp.querySelector<T>(s)!;
  const video = $<HTMLVideoElement>('[data-vp-video]');
  const bild = $<HTMLElement>('[data-vp-bild]');
  const leiste = $<HTMLElement>('[data-vp-leiste]');
  const start = $<HTMLButtonElement>('[data-vp-start]');
  const untertitel = $<HTMLElement>('[data-vp-untertitel]');
  const play = $<HTMLButtonElement>('[data-vp-play]');
  const jetzt = $<HTMLElement>('[data-vp-jetzt]');
  const gesamt = $<HTMLElement>('[data-vp-gesamt]');
  const regler = $<HTMLInputElement>('[data-vp-position]');
  const gespielt = $<HTMLElement>('[data-vp-gespielt]');
  const geladen = $<HTMLElement>('[data-vp-geladen]');
  const tempo = $<HTMLSelectElement>('[data-vp-tempo]');
  const ut = $<HTMLButtonElement>('[data-vp-ut]');
  const sprachwahl = $<HTMLSelectElement>('[data-vp-sprache]');
  const ton = $<HTMLButtonElement>('[data-vp-ton]');
  const transkriptKnopf = $<HTMLButtonElement>('[data-vp-transkript]');
  const vollbild = $<HTMLButtonElement>('[data-vp-vollbild]');
  const laden = $<HTMLAnchorElement>('[data-vp-laden]');
  const listen = [...vp.querySelectorAll<HTMLOListElement>('[data-vp-zeilen]')];

  // eigene Steuerung an, Untertitel zeichnet der Player selbst
  video.controls = false;
  for (const track of video.textTracks) track.mode = 'disabled';
  leiste.hidden = false;
  start.hidden = false;
  vp.classList.add('vp--bereit');

  const vorlieben = vorliebenLesen();
  let liste = listen[0];
  let zeilen: HTMLButtonElement[] = [];
  let aktiv = -1;
  let ziehen = false;

  // ---------- Transkript ----------
  let nutzerBis = 0, eigenesScrollen = 0;
  for (const l of listen) {
    l.addEventListener('scroll', () => { if (performance.now() > eigenesScrollen) nutzerBis = performance.now() + 4000; }, { passive: true });
    l.addEventListener('click', (e) => {
      const zeile = (e.target as Element).closest<HTMLButtonElement>('[data-start]');
      if (!zeile) return;
      video.currentTime = Number(zeile.dataset.start);
      nutzerBis = 0;
      video.play().catch(() => {});
      aktualisieren();
    });
  }
  const mitnehmen = (zeile: HTMLElement) => {
    if (performance.now() < nutzerBis || liste.hidden || !liste.clientHeight) return;
    const ziel = zeile.offsetTop - liste.clientHeight / 3;
    eigenesScrollen = performance.now() + 900;
    liste.scrollTo({ top: Math.max(0, ziel), behavior: motionOk() ? 'smooth' : 'auto' });
  };

  const spracheSetzen = (lang: string) => {
    for (const l of listen) l.hidden = l.dataset.vpZeilen !== lang;
    liste = listen.find((l) => !l.hidden) ?? listen[0];
    zeilen = [...liste.querySelectorAll<HTMLButtonElement>('[data-start]')];
    laden.href = laden.dataset[lang] ?? laden.href;
    laden.hidden = !laden.dataset[lang];
    aktiv = -2;
    aktualisieren();
  };

  // ---------- Anzeige ----------
  const dauer = () => (Number.isFinite(video.duration) && video.duration > 0 ? video.duration : Number(regler.max));
  function aktualisieren() {
    const t = video.currentTime, d = dauer();
    jetzt.textContent = zeitText(t);
    if (!ziehen) regler.value = String(t);
    regler.setAttribute('aria-valuetext', `${zeitText(t)} / ${zeitText(d)}`);
    gespielt.style.transform = `scaleX(${Math.min(1, t / d)})`;
    const b = video.buffered;
    if (b.length) geladen.style.transform = `scaleX(${Math.min(1, b.end(b.length - 1) / d)})`;

    let i = -1;
    for (let n = 0; n < zeilen.length; n++) if (t >= Number(zeilen[n].dataset.start)) i = n;
    const imSatz = i >= 0 && t < Number(zeilen[i].dataset.ende);
    if (i !== aktiv) {
      zeilen[aktiv]?.removeAttribute('aria-current');
      if (i >= 0) { zeilen[i].setAttribute('aria-current', 'true'); mitnehmen(zeilen[i]); }
      aktiv = i;
    }
    const satz = imSatz ? zeilen[i].querySelector('.vp__satz')?.textContent ?? '' : '';
    untertitel.textContent = satz;
    untertitel.hidden = !vorlieben.ut || !satz;
  }
  let schleife = 0;
  const laufen = () => { aktualisieren(); if (!video.paused) schleife = requestAnimationFrame(laufen); };

  const zustand = () => {
    const laeuft = !video.paused && !video.ended;
    vp.classList.toggle('vp--laeuft', laeuft);
    play.setAttribute('aria-label', (laeuft ? play.dataset.pause : play.dataset.abspielen) ?? '');
    start.hidden = laeuft || ziehen;
  };

  // ---------- Video ----------
  const dauerAnzeigen = () => {
    if (!Number.isFinite(video.duration) || video.duration <= 0) return;
    regler.max = String(video.duration);
    gesamt.textContent = zeitText(video.duration);
    aktualisieren();
  };
  video.addEventListener('loadedmetadata', dauerAnzeigen);
  video.addEventListener('durationchange', dauerAnzeigen);
  video.addEventListener('play', () => {
    // immer nur ein Video
    document.querySelectorAll('video').forEach((v) => { if (v !== video) v.pause(); });
    cancelAnimationFrame(schleife); schleife = requestAnimationFrame(laufen); zustand();
  });
  for (const ev of ['pause', 'ended', 'playing']) video.addEventListener(ev, zustand);
  for (const ev of ['timeupdate', 'seeked', 'progress']) video.addEventListener(ev, aktualisieren);

  const umschalten = () => (video.paused || video.ended ? video.play().catch(() => {}) : video.pause());
  play.addEventListener('click', umschalten);
  start.addEventListener('click', () => { video.play().catch(() => {}); play.focus(); });
  video.addEventListener('click', umschalten);
  $<HTMLButtonElement>('[data-vp-zurueck]').addEventListener('click', () => { video.currentTime = Math.max(0, video.currentTime - 10); });

  regler.addEventListener('pointerdown', () => { ziehen = true; });
  const losgelassen = () => { ziehen = false; zustand(); };
  regler.addEventListener('pointerup', losgelassen);
  regler.addEventListener('pointercancel', losgelassen);
  regler.addEventListener('input', () => { video.currentTime = Number(regler.value); nutzerBis = 0; aktualisieren(); });

  tempo.value = String(vorlieben.tempo);
  if (tempo.selectedIndex < 0) tempo.value = '1';
  video.playbackRate = Number(tempo.value);
  // playbackRate setzt der Browser beim Laden neuer Daten zurück: danach erneut setzen
  video.addEventListener('loadeddata', () => { video.playbackRate = Number(tempo.value); });
  tempo.addEventListener('change', () => { video.playbackRate = Number(tempo.value); vorlieben.tempo = Number(tempo.value); vorliebenMerken(vorlieben); });

  const utSetzen = (an: boolean) => { vorlieben.ut = an; ut.setAttribute('aria-pressed', String(an)); aktualisieren(); };
  utSetzen(vorlieben.ut);
  ut.addEventListener('click', () => { utSetzen(!vorlieben.ut); vorliebenMerken(vorlieben); });

  sprachwahl.addEventListener('change', () => spracheSetzen(sprachwahl.value));

  ton.addEventListener('click', () => { video.muted = !video.muted; });
  video.addEventListener('volumechange', () => ton.setAttribute('aria-pressed', String(video.muted)));

  const transkriptSetzen = (an: boolean) => {
    vorlieben.transkript = an;
    transkriptKnopf.setAttribute('aria-pressed', String(an));
    vp.classList.toggle('vp--ohne-transkript', !an);
    if (an && aktiv >= 0) { nutzerBis = 0; mitnehmen(zeilen[aktiv]); }
  };
  transkriptSetzen(vorlieben.transkript);
  transkriptKnopf.addEventListener('click', () => { transkriptSetzen(!vorlieben.transkript); vorliebenMerken(vorlieben); });

  const vollbildUmschalten = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (bild.requestFullscreen) bild.requestFullscreen().catch(() => {});
    else (video as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
  };
  vollbild.addEventListener('click', vollbildUmschalten);

  bild.addEventListener('keydown', (e) => {
    const ziel = e.target as HTMLElement;
    if (e.altKey || e.ctrlKey || e.metaKey || ziel.matches('select, input')) return;
    const knopf = ziel.matches('button, a');
    switch (e.key) {
      case ' ': case 'k': case 'K': if (knopf && e.key === ' ') return; umschalten(); break;
      case 'ArrowLeft': video.currentTime = Math.max(0, video.currentTime - 5); break;
      case 'ArrowRight': video.currentTime = Math.min(dauer(), video.currentTime + 5); break;
      case 'f': case 'F': vollbildUmschalten(); break;
      case 'c': case 'C': ut.click(); break;
      case 'm': case 'M': ton.click(); break;
      default: return;
    }
    e.preventDefault();
  });

  // Zeilen neu gesetzt (Website-Editor: Transkript bearbeitet) → neu einlesen
  vp.addEventListener('vp-zeilen', () => spracheSetzen(sprachwahl.value));

  spracheSetzen(sprachwahl.value);
  zustand();
}
