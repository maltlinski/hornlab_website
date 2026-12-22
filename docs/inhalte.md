# Inhalte

## Lektionen (`src/content/lektionen/<nummer>.yaml`)

Eine Datei je Lektion, Nummer zweistellig (`00`, `01` …). Jede Lektion hat genau vier Videos, eins je Phase
(`understand`, `explore`, `train`, `apply`), nummeriert `01.1` bis `01.4`. Englisch in Feldern mit `_en`.

| Feld | Bedeutung |
|---|---|
| `titel`, `kurz`, `beschreibung` | Titel, kurzer Name für den Lernpfad, ein Satz zum Konzept (kein Versprechen) |
| `status` | Beispielstand im Mockup: `done`, `new` (nächste), `open`, `locked`. Später aus dem Konto der Person. |
| `videos[].dauer` | `m:ss` |
| `videos[].datei` | optional: Name der Videodateien in `public/videos/` (`00-1` → `00-1.webm`, `.mp4`, `-poster.webp`, `.de.vtt`, `.en.vtt`, `.de.txt`, `.en.txt`). Ohne: „Video folgt“. Untertitel und Transkript kommen aus den `.vtt`-Dateien (docs/entwicklung.md#videoplayer). |
| `videos[].video`, `videos[].poster` | optional: eine bestimmte Video- bzw. Bilddatei in `public/videos/` statt der Namen aus `datei` (legt der Website-Editor beim Austauschen an, docs/bearbeiten.md#videos). |
| `videos[].text` | Erklärung zur Phase |
| `videos[].spuer` | optional: Spür-Moment am Ende der Erklärung |
| `sichtbar` | `false` blendet die Lektion aus (der Lader filtert sie, nichts im HTML) |

Gesperrte Lektionen bekommen keine eigene Seite; ihre Karte sagt „Wird nach Lektion NN freigeschaltet.“

## Wiki (`src/content/wiki/begriffe.yaml`)

Ein Eintrag je Fachbegriff mit `id` (Sprungmarke `/wiki/#id`), `begriff`/`begriff_en`, `text`/`text_en` und
`siehe` (ids verwandter Begriffe). Fachbegriffe heißen überall gleich (Zungendichtung / tongue seal, Mundraum / oral
cavity, Luftmenge / air volume, Luftgeschwindigkeit / air speed, Naturtöne / partials, passive Membran / passive
membrane).

## Feste Texte (`src/settings/texte.json`)

Seite → Abschnitt → Text, je `de` und `en` (leer = Deutsch). Gelesen mit `texte(lang, seite, abschnitt)`.
Tippfehler in Seite, Abschnitt oder Schlüssel fallen beim Build auf.

## Platzhalter im Mockup

- Alle Lektionstexte ab Lektion 02 („Text folgt.“), Videos ab Lektion 02 („Video folgt“), Dauern.
- Videos der Lektionen 00 und 01: Beispielvideos (animierte Skizzen, synthetischer Ton), ihr Transkript ist der
  geplante Sprechertext; Dauern entsprechen den Beispielen. Erzeugt mit `npm run videos:beispiel`.
- Lektionen 00 und 01: Entwurfstexte nach den Grundsätzen des Designsystems – fachlich prüfen.
- Über uns: Namen, Fotos, Biografien. Impressum und Datenschutz: Angaben folgen.
- „Übungsraum“ im Kopf führt zum Übungsraum. Dort gibt es noch keine Konten, siehe [intern.md](intern.md).
