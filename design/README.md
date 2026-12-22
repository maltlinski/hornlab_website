# Design

Hier liegt das Design der Website. Die Website liest es **direkt** von hier – eine Änderung in diesem Ordner
ändert die Website mit.

```
design/
  system/                  Das hornlab-Designsystem (Quelle der Wahrheit), aus dem Designsystem-Artifact „hornlab“
    README.md              Regeln: Grundsätze, Sprache, Farbe, Phasen, Typografie, Raum, Form, Bild, Bewegung, Zustände …
    tokens.css             alle Tokens (Farben hell/dunkel, Abstände, Radien, Schatten, Bewegung, Schriften, Textstile)
    tokens.json            dieselben Werte mit Notizen (z. B. Mobilgrößen der Überschriften)
    components/bundle.css  Stile der Bausteine (hl-*): Logo, Button, PhaseTag, PhaseNav, LessonCard, FeelCue, …
    components/*/README.md Richtlinie je Baustein
    assets/Icons, Logos    SVG-Dateien
  entwuerfe/               Entwürfe, noch nicht gebaut (interner Bereich: 2026-12-interner-bereich/KONZEPT.md)
```

## Was ändert sich automatisch?

| Änderung im Designsystem | Wirkung auf der Website |
|---|---|
| Farben, Abstände, Radien, Schatten, Bewegung (`tokens.css`) | überall, hell und im Übungsmodus (dunkel) |
| Textstile (`.display-xl`, `.heading-2`, `.lead`, `.eyebrow` … in `tokens.css`) | überall, wo die Klassen stehen; die Mobilgrößen setzt `src/styles/global.css` mit `clamp()` |
| Aussehen der Bausteine (`components/bundle.css`) | sofort: die Website bindet die Datei direkt ein (`src/layouts/Base.astro`); nur die Google-Fonts-Zeile darin fällt beim Bauen weg |
| Icons (`assets/Icons/*.svg`) | sofort (`src/components/ui/Icon.astro` liest die Dateien) |
| Logo | Pfade (Striche und Wortmarke) stehen in `src/components/ui/Logo.astro` (wie in `assets/Logos/hornlab-logo.svg`) – bei einer neuen Form dort nachziehen; Favicon: `public/favicon.svg` (wie `hornlab-app-icon-light.svg`) |
| **Neue** Schriftfamilie | `npm run design:check` meldet es – Schrift einmal in `src/styles/fonts.css` einbinden (wir laden nichts von Google) |
| Markup der Bausteine (`components/bundle.js`, React) | nicht automatisch: Die Website hat eigene Astro-Bausteine mit denselben Klassen in `src/components/ui/` |

## Neues Designsystem übernehmen

1. Designsystem-Artifact „hornlab“ ändern, Dateien aus `project/` herunterladen.
2. Importieren:

   ```bash
   npm run design:import -- ../pfad/zum/project
   ```

   Das Skript findet den Ordner mit `tokens.css` und `README.md`, überschreibt und ergänzt `design/system/`
   (es löscht nichts) und prüft alles.
3. `npm run dev` ansehen, dann committen.

## Die Sicherheitsprüfung

`npm run design:check` läuft vor jedem Build. Sie bricht ab, wenn

- eine Datei des Designsystems fehlt, die die Website einbindet,
- die Website ein Token benutzt, das es nicht (mehr) gibt,
- die Website Rohwerte (`--paper-50`, `--brass-500` …) statt semantischer Namen (`--surface`, `--brass` …) benutzt.

Sie zeigt außerdem bewusste Abweichungen (`src/styles/overrides.css`, derzeit keine) und Schriften, die die Website
noch nicht selbst hostet. Kontraste, Marke und „eine Hauptaktion pro Seite“ prüfen die Tests (`npm test`).
