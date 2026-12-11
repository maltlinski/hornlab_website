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
| JSON in `<script>` nur mit `jsonImHtml()` | `src/lib/json-im-html.ts` |
| Urhebernennung der Gestaltung (Fuß, Impressum, `<meta name="designer">`) | `src/settings/gestaltung.ts` |
| Tests: jede Seite lädt ohne Fehler, ohne externe Anfragen, ohne seitliches Scrollen, axe (WCAG 2.1 AA), Computer und Handy | `tests/site.spec.ts`, `playwright.config.ts` |
| CI und Veröffentlichung auf GitHub Pages | `docs/github-workflows/` (Vorlagen, von Hand nach `.github/workflows/`) |

Bewusst **nicht** übernommen (noch nicht nötig): Supabase und interner Bereich, Redaktion, News, Kalender,
Einwilligung für externe Dienste, GSAP/Lenis. Kommt ein Login für den Kurs, ist der interne Bereich der
TanzNetz-Website die Vorlage (Supabase mit Row Level Security, `PUBLIC_SUPABASE_*` im `env`-Schema).

## Grundsätze

- **Inhalte gehören nicht in den Code.** Lektionen und Wiki in `src/content/`, feste Texte in `src/settings/texte.json`.
  Siehe [inhalte.md](inhalte.md).
- **Statisch zuerst.** JavaScript nur, wo Interaktion nötig ist (Menü, PhaseNav, Übungsmodus), als Skript in der
  jeweiligen Komponente. Ohne JavaScript bleibt alles lesbar (alle Phasen untereinander, Menü offen).
- **Links zu Seiten immer über `url(lang, 'route')`**, zu Dateien über `href()`.
- **Neue Seite:** Route in `routes` (`src/lib/i18n.ts`), View in `src/views/`, Seitendatei unter `src/pages/` und
  `src/pages/en/`, Texte in `texte.json`, Seite in die Liste von `tests/site.spec.ts`.
- **Keine Drittanbieter.** Die Tests sperren jede Anfrage an andere Server. Ein Video-Anbieter braucht später eine
  Einwilligung (Vorlage: `ConsentEmbed` der TanzNetz-Website).

## Designsystem (Hausregeln in Kurzform)

Vollständig in [design/system/README.md](../design/system/README.md); Ablauf bei Änderungen in
[design/README.md](../design/README.md).

- **Nur semantische Tokens** (`--surface`, `--ink-muted`, `--clay`, `--brass-ink` …), nie Rohwerte (`--paper-50`) –
  `design:check` bricht sonst ab. Abweichungen nur in `src/styles/overrides.css`.
- **Ruhe vor Reiz:** viel `surface`, wenige Farbflächen. Messing ~10 %, Terrakotta ~5 %, Hellblau höchstens 3 %.
- **Eine Hauptaktion pro Ansicht:** höchstens ein `primary`-Button je Seite (geprüft von `tests/marke.spec.ts`).
- **Messing ist nie Schrift auf hellem Grund** – dafür `--brass-ink`. Links in `--clay-ink`.
- **Linien vor Schatten:** Karten auf `surface-raised` mit Haarlinie in `--line`; `shadow-md` nur bei Hover.
- **Phasen** immer mit Farbe UND Form (PhaseTag, PhaseNav), Namen englisch in beiden Sprachen.
- **Typografie:** Outfit für Überschriften und Bedienung, Figtree für Lesetext, IBM Plex Mono für Rubriken, Zahlen,
  Zeiten. Textstile als Klassen aus `tokens.css` (`display-xl`, `heading-2`, `lead`, `body`, `eyebrow`, `data` …).
- **Bewegung erklärt, sie schmückt nicht.** Nichts bewegt sich von selbst; `prefers-reduced-motion` schaltet alles ab.
- **Übungsmodus** (`data-theme="dark"`) nur im Kursbereich (`uebungsmodus` an `Page`), Startseite, Wiki und Marketing
  bleiben hell.
- **Marke:** immer `hornlab`, ein Wort, klein. Texte in Du-Form, sachlich, ohne Ausrufezeichen und Emojis
  (geprüft von `tests/marke.spec.ts`).

## Bausteine

`src/components/ui/` setzt die Bausteine des Designsystems als Astro-Komponenten um, mit denselben Klassen (`hl-*`),
deren Stile direkt aus `design/system/components/bundle.css` kommen: `Logo`, `Button`, `Icon`, `PhaseTag`,
`PhaseNav`, `LessonCard`, `PathProgress`, `FeelCue`, `AudienceCard`. Die Richtlinie je Baustein steht in
`design/system/components/<Name>/README.md`.

`src/components/sections/`: `Header`, `Footer`, `PageIntro` (Kopf der Unterseiten), `Cover` (Bildfläche im Hero nach
dem Cover des Designsystems), `Mundraum` (Skizze des Querschnitts, bis die Illustration aus dem Branding kommt).

## Tests

```bash
npm run build && npm test
```

Jeder Test läuft als Computer und als Handy (Pixel 7), außer den Regeln ohne Browser (`marke.spec.ts`, liest `dist/`).
