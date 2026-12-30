# Weiterentwickeln

## Herkunft der Technik

Das Gerüst stammt aus der Website des TanzNetzDresden e.V. und folgt denselben Grundsätzen:

| Übernommen | Wo |
|---|---|
| Astro, statischer Build, TypeScript strict | `astro.config.mjs`, `tsconfig.json` |
| Zweisprachig: Deutsch ohne Präfix, Englisch unter `/en/` mit eigenen Adressen | `src/lib/i18n.ts` (`routes`, `url()`, `loc()`, `tr()`) |
| Links unabhängig vom Unterpfad (GitHub Pages) | `href()` in `src/lib/url.ts` |
| Feste Texte als JSON statt im Code, typisiert | `src/settings/texte.json`, `texte()` in `src/lib/texte.ts` |
| Inhalte als Content Collections mit Schema | `src/content.config.ts` |
| Seiten = dünne Hülle, Inhalt in Views (für beide Sprachen gleich) | `src/pages/`, `src/views/` |
| Designsystem als Quelle der Wahrheit, Prüfung vor jedem Build, Import-Skript | `design/`, `scripts/design-check.mjs`, `scripts/design-import.mjs` |
| Schriften selbst gehostet (WOFF2 über @fontsource), Vorabladen der zwei wichtigsten | `src/styles/fonts.css`, `src/layouts/Base.astro` |
| Seitenwechsel mit Vorausladen und `@view-transition` | `astro.config.mjs` (prefetch), Kopf in `Base.astro` |
| Weiches Scrollen (Lenis) und Animations-Basis (GSAP, ScrollTrigger, SplitText) | `src/scripts/`, siehe [Bewegung](#bewegung) |
| JSON in `<script>` nur mit `jsonImHtml()` | `src/lib/json-im-html.ts` |
| Daten im Browser als Text einsetzen (`textContent`, `neu()`), nicht über `innerHTML`; Adressen aus den festen Routen | `src/scripts/intern/plan.ts`, Test `tests/sicherheit.spec.ts` |
| Urhebernennung der Gestaltung (Fuß, Impressum, `<meta name="designer">`) | `src/settings/gestaltung.ts` |
| Tests: jede Seite lädt ohne Fehler, ohne externe Anfragen, ohne seitliches Scrollen, axe (WCAG 2.1 AA), Computer und Handy | `tests/site.spec.ts`, `playwright.config.ts` |
| CI und Veröffentlichung auf GitHub Pages | `docs/github-workflows/` (Vorlagen, von Hand nach `.github/workflows/`) |

Übernommen und angepasst: der Website-Editor („Seite bearbeiten“), hier ohne Anmeldung und ohne Supabase, siehe
[bearbeiten.md](bearbeiten.md).

Der Übungsraum (interner Bereich) ist für hornlab neu entworfen; Konten über Supabase sind vorbereitet und noch aus,
siehe [intern.md](intern.md).

Bewusst **nicht** übernommen (noch nicht nötig): Redaktion, News, Kalender, Einwilligung für externe Dienste.

## Grundsätze

- **Inhalte gehören nicht in den Code.** Lektionen und Wiki in `src/content/`, feste Texte in `src/settings/texte.json`.
  Siehe [inhalte.md](inhalte.md).
- **Statisch zuerst.** JavaScript nur, wo Interaktion nötig ist (Menü, Leiste der Lektion, Übungsmodus), als Skript in der
  jeweiligen Komponente. Ohne JavaScript bleibt alles lesbar (alle Phasen untereinander, Menü offen).
- **Links zu Seiten immer über `url(lang, 'route')`**, zu Dateien über `href()`.
- **Neue Seite:** Route in `routes` (`src/lib/i18n.ts`), View in `src/views/`, Seitendatei unter `src/pages/` und
  `src/pages/en/`, Texte in `texte.json`, Seite in die Liste von `tests/site.spec.ts`.
- **Keine Drittanbieter.** Die Tests sperren jede Anfrage an andere Server. Ein Video-Anbieter braucht später eine
  Einwilligung (Vorlage: `ConsentEmbed` der TanzNetz-Website).

## Designsystem (Hausregeln in Kurzform)

Vollständig in [design/system/README.md](../design/system/README.md); Ablauf bei Änderungen in
[design/README.md](../design/README.md).

- **Nur semantische Tokens** (`--surface`, `--ink-muted`, `--action`, `--brass-ink` …), nie Rohwerte (`--paper-50`) –
  `design:check` bricht sonst ab. Abweichungen nur in `src/styles/overrides.css`.
- **Ruhe vor Reiz:** viel `surface`, wenige Farbflächen. Farben aus dem Logo: Blau (Hauptaktion, Luft) ~10 %, Orange (Horn) ~8 %, dazu das Schwarz der Wortmarke.
- **Eine Hauptaktion pro Ansicht:** höchstens ein `primary`-Button je Seite (geprüft von `tests/marke.spec.ts`).
- **Messing ist nie Schrift auf hellem Grund** – dafür `--brass-ink`. Links in `--action-ink`.
- **Linien vor Schatten:** Karten auf `surface-raised` mit Haarlinie in `--line`; `shadow-md` nur bei Hover.
- **Phasen** immer mit Farbe UND Form (PhaseTag, PhaseNav), Namen englisch in beiden Sprachen.
- **Typografie:** Outfit für Überschriften und Bedienung, Figtree für Lesetext, IBM Plex Mono für Rubriken, Zahlen,
  Zeiten. Textstile als Klassen aus `tokens.css` (`display-xl`, `heading-2`, `lead`, `body`, `eyebrow`, `data` …).
- **Bewegung erklärt, sie schmückt nicht.** Nichts bewegt sich von selbst; `prefers-reduced-motion` schaltet alles ab.
- **Übungsmodus** (`data-theme="dark"`) nur im Kursbereich (`uebungsmodus` an `Page`), Startseite, Wiki und Marketing
  bleiben hell.
- **Marke:** immer `hornlab`, ein Wort, klein. Texte in Du-Form, sachlich, ohne Ausrufezeichen und Emojis
  (geprüft von `tests/marke.spec.ts`).

## Bewegung

Grundlage ist die Regel des Designsystems: **Bewegung erklärt, sie schmückt nicht.** Nichts bewegt sich von selbst
(keine Schleifen), jede Animation läuft höchstens einmal oder auf Knopfdruck. Bei `prefers-reduced-motion` passiert
nichts: kein weiches Scrollen, alles steht sofort da, Erklär-Animationen zeigen den Endzustand mit Pfeil.

| Was | Wo | Takt |
|---|---|---|
| Regeln, Kurven, Dauern aus den Tokens (`dauer('explain')`) | `src/scripts/bewegung.ts` | `EASE` = ease-out, `ERKLAEREN` = ease-in-out |
| GSAP ohne / mit ScrollTrigger (an Lenis gekoppelt) | `src/scripts/gsap-kern.ts`, `src/scripts/gsap.ts` | – |
| Weiches Scrollen, Sprungmarken gleiten (`gleitenZu()`), Fokus springt mit | `src/scripts/smooth-scroll.ts` | `LERP` 0,1, `ANKER_DAUER` 1,2 s |
| Alles zusammen, einmal je Seite aus `Base.astro` | `src/scripts/seite.ts` | – |
| Auftakt der Startseite: Das Logo zeichnet sich groß (Horn, Kolben, Logo), gleitet in die Kopfleiste und gibt die Seite frei. Nur beim ersten Aufrufen der Website im Tab (`sessionStorage`, entschieden in `Base.astro`), überspringbar mit Klick, Taste, Scrollen | `src/scripts/auftakt.ts`, `<Page auftakt>`, Klassen `auftakt*` in `global.css` | 2,6 s, dann 2 × duration-slow |
| Logo mit der Maus: das Zeichen zeichnet sich einmal neu, der Name bleibt stehen | `src/scripts/logo-animation.ts`, Ablauf als Rechnung `src/lib/logo-ablauf.ts` | 2,6 s |
| Auftritt der Köpfe (Startseite, `PageIntro`, Lektion): Rubrik, Titel Wort für Wort, dann der Rest | `src/scripts/auftritt.ts`, `data-kopf-auftritt` / `-vor` / `-titel` / `-folgt` | `AUFTRITT` |
| Bildfläche der Startseite: Raster erscheint, Viertelbögen zeichnen sich vom Schallbecher aus, die Treppe der Naturtöne steigt (Strich über stroke-dashoffset) | `src/scripts/cover.ts`, `Cover.astro` | duration-explain |
| Hornis Schlüssel: rutscht vom Mundstück, fällt, der Ton schwingt; „Noch einmal“ | `src/scripts/gravitation.ts`, `Gravitation.astro` | 5 s |
| DJ-Pult: führt sich einmal kurz selbst vor (lauter, dann höher) | `src/scripts/dj-pult.ts`, `DjPult.astro` | 6 s |
| Einblenden beim Scrollen (Karten, Abschnittsköpfe, Listen) | `src/scripts/einblenden.ts`, `data-einblenden` | 16 px, gestaffelt |
| Lernpfad füllt sich Station für Station; Luft-Icon im Spür-Moment zeichnet sich | `data-zeichnen` → Klasse `is-in`, CSS in `PathProgress.astro` und `global.css` | duration-slow / duration-explain |
| Mundraum: Zungenhub, Luftstrom, 45°-Achse; „Noch einmal ansehen“ | `src/scripts/mundraum.ts`, `Mundraum.astro` | duration-explain |
| Lernansicht einer Lektion: Marke mit Kerbe gleitet in der Leiste zum aktiven Video, der Pfad füllt sich bis dorthin, das neue Panel steigt aus der Richtung auf, in die man geht; Weiter/Zurück gleitet zum Anfang des Panels; beim Aufrufen kommen die Videos der Leiste nacheinander herein | Skript in `LektionView.astro` | duration-slow |
| Übungsmodus blendet über (View Transition) | Skript in `LektionView.astro` | duration-slow |
| Hover der Einstiegskarten: Viertelscheibe wächst leicht | `global.css` | duration-slow |

**Kein Aufblitzen, nie unsichtbar:** `Base.astro` setzt vor dem ersten Bild die Klasse `bewegung` (nur wenn Bewegung
erlaubt ist). Damit hält `global.css` die Teile, die auftreten (`data-kopf-*`, `data-vorab-aus`), unsichtbar, bis
`seite.ts` die Anfangszustände gesetzt hat und `bewegung-bereit` setzt. Startet das Skript nicht, nimmt `Base.astro`
`bewegung` nach 2,5 s wieder weg. Eingeblendet wird nur, was beim Aufrufen unterhalb des Bildschirms liegt, und nur
über `opacity` – Links darin bleiben mit der Tastatur erreichbar. Fehler in einer Animation fängt `seite.ts` ab.

**Neue Animation:** erst fragen, was sie erklärt. Dann Dauer und Kurve aus `bewegung.ts`, Anfangszustand mit GSAP
(`from`/`fromTo`) oder an `.bewegung` gebunden, Test in `tests/bewegung.spec.ts`. Das Logo bewegt sich nur
mit seiner eigenen Animation (Logo-README), sonst keine Effekte.

## Gravitation

Abschnitt der Startseite gleich unter dem Kopf (`src/components/sections/Gravitation.astro`, Verhalten
`src/scripts/gravitation.ts`, Id `gravitation` in `aufbau.json`, nicht duplizierbar). Er zeigt den Satz „So sicher wie die
Gravitation“: Ein losgelassener Schlüssel fällt immer, und ein abgedichteter Mundraum mit Luftstrom lässt den Ton schwingen.
Der Vergleich gilt der Physik, nicht dem Lernerfolg. Texte in `texte.json` → `startseite` → `gravitation`.

- **Ablauf:** einmal, sobald die Szene im Bild ist, etwa 5 s. Horni neigt sich, der Schlüssel rutscht vom Mundstück und
  fällt, im Querschnitt hebt sich die Zunge. Beim Aufschlag schwingen Boden und Ton, dann spielt Horni. Am Scrollen
  hängt nichts. „Noch einmal“ spielt es erneut ab.
- **Selbst loslassen:** Den Schlüssel kann man mit Maus oder Finger greifen, eine Hand hält ihn, er pendelt und lässt sich
  werfen. Der Satz darunter zählt mit. Neben dem Schlüssel scrollt der Finger die Seite wie immer.
- **Fallphysik:** `src/lib/fallen.ts` (starrer Körper mit Stoß und Reibung, reine Rechnung). Formen von Schlüssel, Hand,
  Zunge und Welle: `src/lib/schluessel.ts`. Horni kommt aus `linie-ruhe.svg` des Designsystems.
- **Nur ein Horni:** Solange die Szene im Bild ist, blendet sich der Horni unten rechts aus (`data-horni-weg` an `<html>`),
  außer sein Menü ist offen.
- **„Bewegung reduzieren“**, Website-Editor und ohne Skript: Endzustand aus dem HTML. Steht Hornis Schalter „Bewegt sich von
  selbst“ auf aus, läuft die Szene nur auf Knopfdruck oder wenn man den Schlüssel greift.

Test: `tests/gravitation.spec.ts`.

## DJ-Pult

Eigener Abschnitt der Startseite unter der Gravitation (`src/components/sections/DjPult.astro`, Verhalten `src/scripts/dj-pult.ts`,
Id `pult` in `aufbau.json`, nicht duplizierbar): das Horn als Pult mit zwei Tellern, Lautstärke (Luftmenge, Orange) und
Tonhöhe (Luftgeschwindigkeit, Blau). Texte in `texte.json` → `startseite` → `pult`: Kopf, drei Absätze Erklärung,
Beschriftungen und die Sätze unter dem Pult.

- **Aufbau:** breit links Überschrift und Erklärung, rechts das Pult, alles auf einem Bildschirm; schmal untereinander.
  Am Scrollen hängt keine Bewegung (außer dem Einblenden wie überall).
- **Vorführung:** einmal, stumm, 6 s, sobald das Pult im Bild ist: erst lauter, dann höher. Jede Berührung beendet sie.
- **Teller drehen:** Maus, Finger oder Pfeiltasten (unsichtbare Regler). 270 Grad sind der ganze Bereich. Mit dem Finger
  scrollt senkrechtes Wischen über den Teller die Seite, außer am runden Knopf auf der Bahn.
- **Technik:** getrennt ändert sich nur der eine Wert, gekoppelt zieht er den anderen zu 80 % mit.
- **Start:** Die Teller laufen, dazu ein synthetischer Ton (Web Audio, nur nach einem Klick). Er geht aus, sobald das Pult
  aus dem Bild oder der Tab in den Hintergrund geht.
- **„Bewegung reduzieren“** und Website-Editor: keine Vorführung.

Test: `tests/dj-pult.spec.ts`.

## Horni

Das Maskottchen unten rechts auf jeder Seite (`src/components/Horni.astro`, eingebunden in `Base.astro`). Es ist ein
verspielter Begleiter: Es schwebt, blinzelt, schaut dorthin, wo sich Maus oder Finger bewegen, und liest mit – die eine
Ausnahme von „nichts bewegt sich von selbst“. Ein Klick öffnet ein Menü mit seinen Animationen; jede spielt einmal
(Schleifen einige Durchgänge, mindestens 4,4 s), danach kehrt Horni in die Ruhe zurück.

| Wann | Was Horni tut |
|---|---|
| erste Seite im Tab | grüßt; nach dem Auftakt der Startseite zeichnet er sich wie das Logo |
| Tab war über 5 min im Hintergrund | grüßt |
| Seite nicht gefunden | Kieks |
| Video zu Ende, Übung (ohne Schmerz) ins Protokoll gespeichert | geschafft |
| DJ-Pult: Start, lauter, höher, ohne Technik | spielt, Luftmenge, Luftgeschwindigkeit, Kieks |
| Ansatzmodell: höherer Ton | Luftgeschwindigkeit |
| ein Text ab 110 Zeichen steht 2 s im Bild | holt die Brille aus dem Schallbecher und liest mit, jeden Text einmal, etwa im Lesetempo; danach nickt er. Die Brille bleibt auf, auch beim Scrollen und bei Gesten, bis 40 s nichts Neues zu lesen ist (12 s, wenn eine Animation ansteht oder er müde ist); dann steckt er sie wieder weg |
| alle 8 bis 16 s in der Ruhe | eine Geste: umsehen, zwinkern, Kopf neigen, wiegen, kurzer Ausflug nach links und zurück |
| alle 45 bis 90 s, über Seitenwechsel hinweg gezählt | eine Animation aus `VON_SELBST`, nie zweimal dieselbe nacheinander |
| ein Video läuft | schaut zum Video, sonst nichts |
| 2,5 min keine Eingabe | schläft, bis sich etwas rührt |
| Maus oder Finger streicht über ihm hin und her | wippt vergnügt im Takt |

- Anlässe und Auswahl stehen in `src/lib/horni.ts` (`ANLAESSE`, `VON_SELBST`), Gesten (`GESTEN`) und Zeiten in `src/scripts/horni.ts`. Ein
  Skript meldet einen Anlass mit `rufeHorni('…')` (`src/scripts/horni-ruf.ts`), eine Seite mit `data-horni-anlass="…"`.
- Damit es nicht zu viel wird: jeder Anlass einmal je Seitenaufruf (außer „geschafft“ und Streicheln), nur aus der Ruhe heraus, nicht bei
  offenem Menü. Von sich aus tut er nichts, solange jemand schreibt.
- Schalter „Bewegt sich von selbst“ im Menü: aus heißt, Horni steht ganz still und spielt nur auf Klick (WCAG 2.2.2).
  Gemerkt im Browser (`localStorage` „hornlab-horni“).

- Zeichnungen: `design/system/assets/Horni/` (`schleife/`, `einmal/`), unverändert wie geliefert. Welche im Menü stehen und
  in welcher Reihenfolge: `HORNI` in `src/lib/horni.ts`; Namen in `texte.json` → `allgemein` → `horni` (Id mit Unterstrichen).
- Jede Zeichnung bekommt einen eigenen Schatten-Baum: Die Klassen in den Dateien heißen in jeder anders und wie Bausteine des
  Designsystems (`hl-*`). `HORNI_STIL` macht dort aus den festen Farben Tokens und füllt den Körper mit `surface-raised`.
- Verhalten: `src/scripts/horni.ts`. Die Zeichnungen lädt es erst, wenn sie gebraucht werden; in der Seite steht nur die Ruhe.
- „Bewegung reduzieren“: Horni steht still und zeigt Standbilder, das Menü sagt das dazu.
- Ausgeblendet in der laufenden Übung (dort liegt „Weiter“ an der Stelle), neben der Szene [Gravitation](#gravitation), im Website-Editor, beim Drucken, ohne Skripte.
  Fuß und Übungsraum lassen unten Platz, damit er nichts verdeckt. Test: `tests/horni.spec.ts`.

## Bausteine

`src/components/ui/` setzt die Bausteine des Designsystems als Astro-Komponenten um, mit denselben Klassen (`hl-*`),
deren Stile direkt aus `design/system/components/bundle.css` kommen: `Logo`, `Button`, `Icon`, `PhaseTag`,
`PhaseNav`, `LessonCard`, `PathProgress`, `FeelCue`, `AudienceCard`. Die Richtlinie je Baustein steht in
`design/system/components/<Name>/README.md`.

`VideoPlayer` ist noch nicht im Designsystem (dort nachtragen), siehe [Videoplayer](#videoplayer). Ebenso das
`Ansatzmodell`, das `DjPult` und die `Gravitation` (`src/components/sections/`), siehe [Ansatzmodell](#ansatzmodell),
[DJ-Pult](#dj-pult) und [Gravitation](#gravitation).

`src/components/sections/`: `Header`, `Footer`, `PageIntro` (Kopf der Unterseiten), `Cover` (Bildfläche im Hero nach
dem Cover des Designsystems), `Gravitation`, `DjPult`, `Mundraum` (Skizze des Querschnitts, bis die Illustration aus dem Branding kommt).

## Videoplayer

Videos der Lektionen spielt `src/components/ui/VideoPlayer.astro` ab, aufgebaut wie bei edX: links das Video mit
eigener Leiste (Abspielen, 10 s zurück, Zeit, Position, Tempo, Untertitel, Sprache DE/EN, Ton, Transkript ein/aus,
Vollbild), rechts das Transkript. Die laufende Zeile ist markiert (`aria-current`) und bleibt im Blick; scrollt man
selbst im Transkript, hält es 4 s still. Ein Klick auf eine Zeile springt an die Stelle. Untertitel zeichnet der
Player selbst über das Bild (Designsystem: `body-s` auf `surface-inverse`, 85 %). Tempo, Untertitel und Transkript
merkt sich der Browser (`localStorage` „hornlab-player“). Tasten im Player: Leertaste/K, ←/→ (5 s), F, C, M.
Es läuft immer nur ein Video, ein Phasenwechsel hält es an, nichts startet von selbst.

- Dateien: `public/videos/<datei>.webm` (VP9/Opus) und `.mp4` (H.264/AAC, für Safari), `<datei>-poster.webp`,
  Untertitel `<datei>.de.vtt`/`.en.vtt`, Transkript zum Herunterladen `<datei>.de.txt`/`.en.txt`.
  Welche Datei zu welchem Video gehört, steht in der Lektion (`videos[].datei`, docs/inhalte.md).
  Eigene Dateien statt dieser Namen: `videos[].video` und `videos[].poster` (legt der Website-Editor beim
  Austauschen an, [bearbeiten.md#videos](bearbeiten.md#videos)). Fehlt die Videodatei, steht „Video folgt“; fehlen
  Untertitel, steht „noch kein Transkript“.
- Das Transkript liest `src/lib/video.ts` beim Bauen aus den `.vtt`-Dateien; es steht also im HTML und ist auch
  ohne Skript lesbar (dann mit normalem `<video controls>`).
- Verhalten: `src/scripts/videoplayer.ts`, Test `tests/video.spec.ts`.

**Beispielvideos (Mockup):** `npm run videos:beispiel` erzeugt alle acht Videos der Lektionen 00 und 01 neu
(`scripts/beispielvideos/`, braucht ffmpeg mit libvpx-vp9, libopus, libx264; einzelne: `-- 00-1 01-2`). Sprechertext
mit Zeiten und Bewegung stehen in `drehbuch.mjs`, das Bild zeichnet `szene.html` Bild für Bild (Bildsprache des
Designsystems: Querschnitt Mundraum, Luftkanäle, Atemring, Tonverlauf), der Ton (Hornklang, Atem) entsteht aus
denselben Spuren. Ein Video dauert etwa eine Minute zu erzeugen. Echte Videos ersetzen später einfach die Dateien –
von Hand oder im Website-Editor („Video bearbeiten“ am Player), dort auch Standbild und Transkript mit Zeiten.

## Ansatzmodell

Auf der Methode-Seite (`#ansatzmodell`) steht das **Ansatzmodell nach Kettschau** zum Ausprobieren:
`src/components/sections/Ansatzmodell.astro`, Verhalten `src/scripts/ansatzmodell.ts`, Texte in `texte.json` unter
`methode → ansatzmodell` (Notennamen rechnet das Skript selbst aus, deutsch „großes F“, „f¹“, englisch „F4“).

- **Tonhöhenbereich:** Ein Regler führt durch den Tonumfang des F-Horns (notiert F2 bis C6, 43 Halbtöne). Je Ton
  ein vorgerendertes Bild (300 Bilder, Nullpunkt = notiert f¹ = Bild 150), darüber als Ebenen die Frontzähne
  (Füllung abschwächbar, Kontur bleibt; die unteren wandern mit dem Kiefer), die Lippen von vorn und der Luftstrom
  (Pfad aus Messwerten, zwischen tief, Nullpunkt und hoch überblendet, Farbe `--air`).
- **Entspannt → Nullpunkt:** 31 Bilder aus der entspannten Kieferhaltung, zum Abspielen (0,25×–1×) und Ziehen.
- **Ton:** synthetischer Platzhalterklang der klingenden Tonhöhe (Web Audio, startet nur nach einem Klick):
  „Ton“ spielt jeden neuen Ton kurz an, „Ton halten“ oder die Leertaste auf dem Regler hält ihn; Stimmton 440/442/443 Hz.
- **Bewegung:** Das Bild gleitet zum neuen Ton, der Luftstrom fließt nur, solange ein Ton klingt oder sich etwas
  ändert (höhere Töne schneller) – keine Schleife. Bei „Bewegung reduzieren“ springt das Bild, der Luftstrom steht.
- **Laden:** Die Bilder (zusammen etwa 9 MB) lädt das Skript erst, wenn das Modell in die Nähe kommt, den Nullpunkt
  zuerst, dann nach außen; die des Übergangs erst mit dem Reiter. Ohne Skript steht das Bild des Nullpunkts da.

**Neue Fassung des Modells übernehmen:** `npm run modell:ansatz -- <pfad/zur/Ansatzmodell….html>` liest die
HTML-Datei des Modells (alle Bilder eingebettet) und schreibt die Bilder nach `public/modelle/ansatzmodell/` und die
Messwerte (Luftstrom, Pfeile, Kiefer, Tonumfang) nach `src/lib/ansatzmodell-daten.json` (`scripts/ansatzmodell/`).
Danach `npm run build && npm test` (Test `tests/ansatzmodell.spec.ts`).

## Website-Editor

„Seite bearbeiten“ unten links auf jeder Seite öffnet `/bearbeiten/`: Texte direkt auf der Seite ändern, alles andere
(Lektionen, Wiki, unsichtbare Texte) in der Seitenleiste, veröffentlichen über GitHub oder als Dateien. Ablauf und
Technik in [bearbeiten.md](bearbeiten.md), Test `tests/bearbeiten.spec.ts`. Im Editor ist die Bewegung aus
(`data-bearbeiten` an `<html>`, `motionOk()`).

Abschnitte und Karten, die sich verschieben und ausblenden lassen, stehen in `src/settings/aufbau.json`. Ansichten
geben sie über `bloecke()` (`src/lib/aufbau.ts`) und `<Block>` (`src/components/Block.astro`) aus; Ausgeblendetes
kommt als `<template>` ins HTML und ist auf der Website nicht zu sehen.

## Tests

```bash
npm run build && npm test
```

Jeder Test läuft als Computer und als Handy (Pixel 7), außer den Regeln ohne Browser (`marke.spec.ts`, liest `dist/`).

**Inhalte ändern die Tests nicht.** Texte, Reihenfolge, Ausgeblendetes, Lektionen und Transkripte ändert die
Redaktion im Website-Editor; jede Veröffentlichung löst die CI aus. Tests prüfen darum Verhalten und Regeln, nicht den
Wortlaut: Erwartungen kommen aus den Dateien (`tests/inhalt.ts`: sichtbare Abschnitte, Lektionen, Zeilen eines
Transkripts) oder relativ zum Stand der Seite (Editor-Tests ziehen die zweite Karte vor die erste, statt eine Reihenfolge
fest zu erwarten). Ein Test für einen Abschnitt, der ausgeblendet sein kann (Ansatzmodell, Mundraum, Lernpfad), läuft
nur, wenn er sichtbar ist. Bleiben als feste Regeln: Marke und Tonfall (`marke.spec.ts`), genau eine `h1` mit Text je
Seite (ist der Titel gelöscht, setzt `PageIntro` die Rubrik unsichtbar als Überschrift ein, `data-ersatz`).
