# hornlab – Website (Mockup)

Erster Entwurf der Website für **hornlab**, den Online-Kurs für funktionales Horntraining.
Technik und Aufbau stammen aus der Website des TanzNetzDresden e.V. (Astro, statischer Build, zweisprachig,
weiches Scrollen mit Lenis, Bewegung mit GSAP, Tests mit Playwright); darüber liegt das hornlab-Designsystem (`design/system/`).

> Stand: Mockup. Texte, Lektionen und Personen sind Platzhalter, der Kursfortschritt ist ein Beispielstand.

## Starten

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # prüft Designsystem und Typen, baut nach dist/
npm test           # Playwright: Funktion, keine externen Anfragen, Barrierefreiheit, Marke
```

Lokal mit vorinstalliertem Chromium: `PW_CHROMIUM=/pfad/zu/chrome npm test`.

## Seiten

| Seite | Deutsch | Englisch | Ansicht |
|---|---|---|---|
| Startseite | `/` | `/en/` | `src/views/HomeView.astro` |
| Methode | `/methode/` | `/en/method/` | `src/views/MethodeView.astro` |
| Kurs (Technik-Bibliothek, Lernpfad) | `/kurs/` | `/en/course/` | `src/views/KursView.astro` |
| Lektion (PhaseNav, Übungsmodus) | `/kurs/00/`, `/kurs/01/` | `/en/course/…` | `src/views/LektionView.astro` |
| Wiki (Begriffe) | `/wiki/` | `/en/wiki/` | `src/views/WikiView.astro` |
| Über uns | `/ueber-uns/` | `/en/about/` | `src/views/UeberView.astro` |
| Impressum, Datenschutz | `/impressum/`, `/datenschutz/` | `/en/legal-notice/`, `/en/privacy/` | `src/views/RechtView.astro` |

## Aufbau

```
design/system/     hornlab-Designsystem (Tokens, Komponenten-Stile, Icons, Logos, Regeln) – Quelle der Wahrheit
src/content/       Lektionen (YAML je Lektion) und Wiki-Begriffe
src/settings/      feste Texte (texte.json, de/en), Gestaltung
src/lib/           i18n (Routen, url(), loc()), texte(), Lektionen laden
src/components/    ui/ = Bausteine des Designsystems als Astro-Komponenten, sections/ = Kopf, Fuß, Hero-Bild …
src/scripts/       weiches Scrollen und Bewegung (Lenis, GSAP), Einstieg seite.ts; Videoplayer
public/videos/     Videos, Untertitel und Transkripte (Beispielvideos: npm run videos:beispiel)
public/modelle/    Bilder des Ansatzmodells (npm run modell:ansatz -- <datei.html>)
src/views/         Seiteninhalte (für beide Sprachen gleich)
src/pages/         dünne Seitendateien, deutsch und unter en/
tests/             Playwright
docs/              Entwicklung, Inhalte, Designsystem
```

Mehr in [docs/entwicklung.md](docs/entwicklung.md), [docs/inhalte.md](docs/inhalte.md), [docs/bearbeiten.md](docs/bearbeiten.md) (Website-Editor), [docs/intern.md](docs/intern.md) (Übungsraum) und [design/README.md](design/README.md).

## Veröffentlichen

`deploy.yml` (Vorlage in `docs/github-workflows/`, einmal von Hand nach `.github/workflows/` übernehmen) baut bei jedem Push auf `main` und veröffentlicht auf GitHub Pages
(Settings → Pages → Source: „GitHub Actions“). Eigene Domain: Variable `SITE_URL` setzen, `BASE_PATH` leer lassen.

## Rechte

Siehe [LICENSE](LICENSE).
