# Hinweise für KI-Assistenten und Entwickler:innen

Website von hornlab (Online-Kurs für funktionales Horntraining) – Astro 7, TypeScript (strict), statischer Build.
Stand: Mockup. Sprache der Inhalte und Kommentare: Deutsch. Technik übernommen von der TanzNetzDresden-Website.

- Lies zuerst `docs/entwicklung.md` (Konventionen, Hausregeln) und `design/system/README.md` (Designsystem).
- Designsystem in `design/system/` nicht von Hand ändern, sondern `npm run design:import -- <pfad>`. Nur semantische
  Tokens, nie Rohwerte (`design:check` bricht sonst ab); Abweichungen nur in `src/styles/overrides.css`.
- Farben aus dem Logo: Blau (`action` für die Hauptaktion und Links, `air` für Linien und Luft), Orange (`brass`), Schwarz
  (`ink`, `surface-inverse`); klar wie eine Vektorgrafik, Striche mit runden Enden. Logo: `src/components/ui/Logo.astro` (Pfade).
  Logo-Animation: Ablauf `src/lib/logo-ablauf.ts`, Auftakt der Startseite `src/scripts/auftakt.ts`, Hover `logo-animation.ts`;
  Bild im Tab: `src/components/TabIcon.astro`.
- „So sicher wie die Gravitation“ auf der Startseite (Abschnitt `gravitation`): Horni lässt einen Schlüssel fallen, man kann ihn
  selbst greifen. `src/components/sections/Gravitation.astro` + `src/scripts/gravitation.ts`, Fallphysik `src/lib/fallen.ts`,
  Formen `src/lib/schluessel.ts`. Siehe `docs/entwicklung.md#gravitation`, Test `tests/gravitation.spec.ts`.
- DJ-Pult auf der Startseite (Abschnitt `pult`): `src/components/sections/DjPult.astro` + `src/scripts/dj-pult.ts`, Texte
  `startseite → pult`; Erklärung neben dem Pult, einmal eine kurze stumme Vorführung, nichts am Scrollen. Siehe `docs/entwicklung.md#dj-pult`, Test `tests/dj-pult.spec.ts`.
- Maskottchen Horni unten rechts: `src/components/Horni.astro` (Menü als Popover), Liste und Stile `src/lib/horni.ts`, Abspielen
  und Verhalten `src/scripts/horni.ts`, Zeichnungen `design/system/assets/Horni/`; darf sich als einziges von selbst bewegen (liest mit, Gesten, kein Hochspringen).
  Anlässe `ANLAESSE` in `src/lib/horni.ts`, Bescheid geben mit `rufeHorni()` aus `src/scripts/horni-ruf.ts`. Siehe
  `docs/entwicklung.md#horni`, Test `tests/horni.spec.ts`.
- Bausteine (`src/components/ui/`) nutzen die Klassen `hl-*` aus `design/system/components/bundle.css`; neue Bausteine
  zuerst im Designsystem anlegen.
- Zweisprachig (de ohne Präfix, en unter /en/): Inhalt in `src/views/`, Seiten in `src/pages/` + `src/pages/en/`.
  Links nur über `url(lang, 'route')` aus `src/lib/i18n.ts`, zu Dateien über `href()`.
- Sichtbare Texte in `src/settings/texte.json` (`texte()`), nicht im Code; `tr()` nur für Screenreader.
  Inhalte in `src/content/` (Lektionen, Wiki), Felder `*_en` mit `loc()`. Siehe `docs/inhalte.md`.
- Marke: immer `hornlab` (ein Wort, klein). Du-Form, sachlich, keine Ausrufezeichen, keine Emojis, keine Superlative.
  Höchstens ein `primary`-Button pro Seite. Geprüft von `tests/marke.spec.ts`.
- Bewegung: Lenis + GSAP (`src/scripts/`, Einstieg `seite.ts` aus `Base.astro`). Bewegung erklärt, nichts läuft in
  Schleife, `prefers-reduced-motion` schaltet alles ab; Dauern/Kurven aus `bewegung.ts`. Attribute `data-kopf-auftritt`,
  `data-einblenden`, `data-zeichnen`, `data-vorab-aus`. Siehe `docs/entwicklung.md#bewegung`, Test `tests/bewegung.spec.ts`.
- Lektionsseite (`src/views/LektionView.astro`): Lernansicht mit dunkler Leiste links (surface-inverse, im Übungsmodus
  surface-raised; Videos der Lektion, Marke mit Kerbe, Pfad, Pfeiltasten), rechts je Video ein Panel mit Weiter/Zurück;
  schmal (≤ 960px) wird die Leiste ein Band. Knöpfe `data-phase-knopf`, Panels `data-phase-panel`, Ziele `data-phase-ziel`.
- Videos: `VideoPlayer.astro` mit mitlaufendem Transkript (wie edX), Verhalten `src/scripts/videoplayer.ts`, Dateien in
  `public/videos/` (Feld `datei` der Lektion), Transkript aus den `.vtt` (`src/lib/video.ts`). Beispielvideos:
  `npm run videos:beispiel` (`scripts/beispielvideos/`). Siehe `docs/entwicklung.md#videoplayer`, Test `tests/video.spec.ts`.
- Ansatzmodell nach Kettschau (Methode-Seite): `src/components/sections/Ansatzmodell.astro` + `src/scripts/ansatzmodell.ts`,
  Bilder `public/modelle/ansatzmodell/`, Messwerte `src/lib/ansatzmodell-daten.json` – beides nur über
  `npm run modell:ansatz -- <datei.html>`. Siehe `docs/entwicklung.md#ansatzmodell`, Test `tests/ansatzmodell.spec.ts`.
- Übungsraum (`/intern/`, `/en/practice/`): Rahmen `src/layouts/Intern.astro`, Ansichten `src/views/intern/`, Verhalten
  `src/scripts/intern/`, Regeln `src/lib/ueben.ts`, Pläne `src/content/ueben/<nummer>.yaml` (fachlich noch ungeprüft). Protokoll
  im Browser; Konten (Supabase, `supabase/migrations/`, Zugriffsregeln mit `supabase/pruefen.sql` prüfen) erst aktiv, wenn
  `src/settings/konto.ts` Zugangsdaten hat. Schmerz ist Gesundheitsdatum: im Konto nur mit Einwilligung speichern. Siehe
  `docs/intern.md`, Test `tests/intern.spec.ts`.
- Website-Editor (ohne Anmeldung): Knopf `src/components/BearbeitenKnopf.astro` → `src/pages/bearbeiten/index.astro`,
  Verhalten `src/scripts/bearbeiten/`, Regeln `src/lib/bearbeiten.ts` (neue Seite → Seitenplan in index.astro; Textfeld in
  Lektionen/Wiki → `TEXTFELDER`; verschiebbarer Abschnitt/Karte → Id in `src/settings/aufbau.json`, Ausgabe mit
  `bloecke()` aus `src/lib/aufbau.ts` und `<Block>`, gerendert nach `vorlage`, Texte mit `texteVon()`, am Ende `<Felder>`).
  Duplizieren/Löschen/Einfügen: `bloecke.ts` + `aufbau-daten.ts`, Kopien `<id>--<n>`, freie Abschnitte `neu-<n>`, Felder
  `src/lib/felder.ts`; nicht kopierbar → `fest` an `<Block>`. Videos (austauschen, Standbild, Transkript/Untertitel mit Zeiten) im
  Video-Fenster `studio.ts`, auf der Seite `videos.ts` (`data-video-ort`), Uploads im Browser `dateien.ts`, VTT `src/lib/vtt.ts`;
  Lektionsfelder `video`/`poster` nennen eigene Dateien. Veröffentlicht per GitHub-Schlüssel im Browser
  (`src/settings/bearbeiten.ts`) oder als Dateien. Siehe `docs/bearbeiten.md`, Test `tests/bearbeiten.spec.ts`.
- Keine externen Anfragen (Schriften selbst gehostet in `src/styles/fonts.css`); geprüft von `tests/site.spec.ts`.
- JSON in `<script>` nur mit `jsonImHtml()`.
- Gestaltung: Name in `src/settings/gestaltung.ts`, genannt im Fuß, im Impressum (`#gestaltung`) und in
  `<meta name="designer">` – nicht entfernen (LICENSE).
- Vor dem Commit: `npm run build && npm test` (lokal ggf. `PW_CHROMIUM=/pfad/zu/chrome`).
