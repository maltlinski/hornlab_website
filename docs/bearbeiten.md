# Website bearbeiten (Editor)

Unten links auf jeder Seite steht **„Seite bearbeiten“**. Der Knopf öffnet dieselbe Seite im Editor
(`/bearbeiten/?seite=…`). Im Mockup ist der Editor für alle offen, ohne Anmeldung. Die Idee stammt aus „Auf der Seite
bearbeiten“ der TanzNetz-Website; hier ist er im Designsystem von hornlab gestaltet und kommt ohne Supabase aus.

## Bedienung

Der Editor arbeitet wie ein Textprogramm: oben rechts „Veröffentlichen“, darunter ein Menüband (Bearbeiten,
Abschnitt/Karte/Feld, Einfügen, Ansicht, Inhalte), darunter die Seite, unten eine Statusleiste mit dem Stand. Die Seitenleiste ist anfangs zu, damit
die Seite den Platz hat; „Alle Texte“ öffnet sie (der Editor merkt sich das).

| Was | Wie |
|---|---|
| Text ändern | Auf den Text klicken und schreiben, die Einfügemarke steht dort, wo du klickst. Fertig mit Enter oder einem Klick daneben, Esc stellt den Text wie vorher her |
| Text in Link oder Knopf | Genauso: ein Klick bearbeitet. **Strg+Klick** (Mac: ⌘+Klick) öffnet den Link. Mit der Tastatur F2 |
| Abschnitt oder Karte verschieben | Beim Überfahren erscheint oben rechts eine kleine Leiste: am Griff ⠿ ziehen (eine Linie zeigt, wo der Teil landet) oder die Pfeile nutzen. Ein Klick in einen Abschnitt wählt ihn, dann gehen auch die Pfeile im Menüband und Alt+Umschalt+Pfeil |
| Video bearbeiten | Knopf „Video bearbeiten“ oben rechts am Player (oder in der Seitenleiste je Video) öffnet das Video-Fenster, siehe [Videos](#videos). Eine Videodatei lässt sich auch direkt auf den Player ziehen |
| Transkript auf der Seite | Eine Zeile im Transkript neben dem Video anklicken und schreiben. Strg+Klick springt im Video an die Stelle |
| Ausblenden | „Ausblenden“ in der kleinen Leiste oder im Menüband. Ausgeblendetes steht im Editor blass mit dem Hinweis „Ausgeblendet“ da und lässt sich wieder einblenden. Auf der Website fehlt es ganz |
| Duplizieren | „Duplizieren“ in der kleinen Leiste oder im Menüband, **Strg+D**. Die Kopie steht direkt dahinter, mit denselben Texten, die sich danach für sich ändern lassen. Geht für Abschnitte, Karten und eingefügte Felder (nicht für Gravitation, DJ-Pult, Ansatzmodell und Mundraum) |
| Löschen | „Löschen“ (Papierkorb) in der kleinen Leiste oder im Menüband, **Entf**, wenn gerade kein Text bearbeitet wird. Strg+Z holt es zurück. Ein fester Text lässt sich auch einzeln löschen: beim Schreiben in der Leiste „Text löschen“ (er ist dann in beiden Sprachen leer, die Website lässt ihn weg) |
| Einfügen | Gruppe „Einfügen“ im Menüband oder „+“ in der kleinen Leiste: **Absatz, Überschrift, Hinweis, Knopf** kommen in den gewählten Abschnitt (hinter das gewählte Feld), **Abschnitt** legt einen neuen Abschnitt mit Überschrift und Absatz hinter dem gewählten an. Wohin ein Knopf führt, wählst du in der kleinen Leiste |
| Schreiben in eingefügten Feldern | Enter am Ende eines Absatzes oder einer Überschrift beginnt einen neuen, leeren Absatz; die Rücktaste in einem leeren Feld nimmt es weg, der Cursor springt ins Feld davor. Umschalt+Enter beendet nur das Schreiben |
| Wo steht der Text? | Beim Überfahren erscheint ein Chip („Startseite › Hero › Titel“). Beim Schreiben erscheint eine Leiste mit Sprache, Zeichenzahl, Hinweisen und den Knöpfen „Wie vorher“ und „In der Seitenleiste“ |
| Andere Seite | Wie auf der Website navigieren (Menü, Links) oder oben „Seite“ wählen. Die Änderungen bleiben erhalten |
| Englisch | Schalter DE/EN. Ein leeres englisches Feld zeigt auf der Website den deutschen Text |
| Ansicht | Computer/Handy. Die Seite erscheint dann 390 px breit |
| Rückgängig/Wiederholen | Knöpfe oben, Strg/⌘+Z und Strg/⌘+Umschalt+Z. Schnelles Tippen am selben Text zählt als ein Schritt |
| Bearbeitbares | Schalter im Menüband: umrandet alles, was sich ändern lässt |

Die **Seitenleiste** hat drei Reiter:

- **Diese Seite:** alle Texte der Seite auf Deutsch und Englisch. Dazu gehört auch, was nicht sichtbar ist: Titel im Browser, Beschriftungen und Platzhalter wie „Lektion {n}“. Außerdem die Lektion oder das Wiki der Seite und die Texte, die auf jeder Seite stehen (Kopf, Fuß).
- **Alle Inhalte:** alles, nach Seiten, Lektionen und Wiki geordnet, mit Suche.
- **Änderungen:** was sich geändert hat, jeweils vorher und neu, mit „Wie vorher“ je Änderung.

Bearbeitbar ist damit alles, was die Website an Inhalt hat:

- `src/settings/texte.json`: alle festen Texte
- `src/content/lektionen/*.yaml`:
  - Titel, Kurzname, Beschreibung, Stand, ob die Lektion sichtbar ist
  - je Video: Nummer, Phase, Titel, Dauer, Text, Spür-Moment, die Videodatei und das Standbild
  - **Neue Lektion** (Seitenleiste auf der Seite „Kurs“ oder unter „Alle Inhalte“): legt `NN.yaml` mit vier Videos an, ausgeblendet, bis „Auf der Website zeigen“ angehakt ist
- Videos und Standbilder in `public/videos/` (hochladen, siehe [Videos](#videos))
- Untertitel und Transkripte `public/videos/*.de.vtt` / `*.en.vtt`, dazu die Textfassung zum Herunterladen (`.txt`)
- `src/content/wiki/begriffe.yaml`: Begriffe, Erklärungen, „Siehe auch“, Begriff anlegen und löschen
- `src/settings/aufbau.json`: Reihenfolge der Abschnitte und Karten je Seite, was ausgeblendet, gelöscht, kopiert oder eingefügt ist (die Texte dazu in `texte.json`)

Nicht im Editor: die Bilder des Ansatzmodells (`npm run modell:ansatz`), das Logo, die Gestaltung. Lektionen und Dateien
lassen sich nicht löschen, nur ausblenden bzw. ersetzen (ein ersetztes Video bleibt im Repository liegen).

## Videos

Das **Video-Fenster** zeigt links das Video, rechts Transkript und Untertitel (eine Datei je Sprache, DE/EN umschaltbar).

| Was | Wie |
|---|---|
| Video austauschen oder hochladen | „Video austauschen“ und Datei wählen, oder die Datei auf das Bild ziehen. MP4 oder WebM, höchstens 95 MB. Die Dauer stellt sich von selbst ein |
| Standbild | „Standbild von dieser Stelle“ nimmt das Bild, an dem das Video gerade steht. „Standbild als Bild“ nimmt ein Foto (JPG, PNG, WebP). Beides wird als WebP gespeichert, höchstens 1920 px breit |
| Video entfernen | Auf der Website steht dann „Video folgt“. Das Transkript bleibt |
| Zeile schreiben | Ins Textfeld klicken. Das Video springt an die Stelle der Zeile, wenn es steht |
| Zeit einer Zeile | ⏱ übernimmt die Stelle im Video, oder die Zeit von Hand eintragen (`1:02.5`). Jede Zeile läuft bis zur nächsten, Endzeiten gibt es nicht. Die Zeilen ordnen sich von selbst |
| Neue Zeile | Enter am Ende einer Zeile oder „Zeile an dieser Stelle“ |
| Zeile löschen | × oder Rücktaste in einer leeren Zeile |
| Untertitel aus einem anderen Programm | „Untertitel-Datei laden“ (`.vtt` oder `.srt`). Das ersetzt die Zeilen dieser Sprache |

Hochgeladene Dateien bleiben im Browser (IndexedDB), bis sie veröffentlicht sind. Sie bekommen einen freien Namen
(`01-1-2.webm`, `01-1-poster-2.webp`); in der Lektion stehen sie in den Feldern `video` und `poster`. Ohne diese Felder
gelten wie bisher `<datei>.webm`/`.mp4` und `<datei>-poster.webp`. Rückgängig und „Wie vorher“ wirken auch hier: Eine
Datei geht nur mit, solange eine Änderung auf sie zeigt.

**Hinweise beim Schreiben** folgen den Regeln der Marke (`tests/marke.spec.ts`): kein Ausrufezeichen, keine Emojis,
„hornlab“ immer klein in einem Wort. Platzhalter wie `{n}` müssen im Text bleiben.

## Speichern und veröffentlichen

Änderungen bleiben **automatisch im Browser** (`localStorage` „hornlab-bearbeiten“), auch über das Schließen hinaus.
Andere sehen sie erst nach dem Veröffentlichen. Dafür gibt es unter „Veröffentlichen“ zwei Wege:

1. **Direkt auf die Website:** mit einem Schlüssel für GitHub (Videos und Bilder gehen als eigene Dateien mit, große Videos brauchen etwas). Das ist ein fine-grained Personal Access Token mit Zugriff nur auf dieses Repository und „Contents: Read and write“. Anlegen unter github.com → Settings → Developer settings → Fine-grained tokens. Der Schlüssel bleibt nur in diesem Browser und geht nur an `api.github.com`.
   - Alle Änderungen landen als ein Commit auf `main` (`src/settings/bearbeiten.ts`).
   - Der Workflow „Deploy“ baut die Website neu, nach etwa zwei Minuten ist die Änderung zu sehen.
   - Angewendet werden die Änderungen auf den neuesten Stand im Repository. Was andere inzwischen geändert haben, bleibt also erhalten.
   - Danach stehen die Änderungen als „veröffentlicht“ in der Liste. Sobald die neu gebaute Website sie selbst zeigt, fallen sie dort weg.
2. **Als Dateien:** Die geänderten Dateien herunterladen und weitergeben. Sie ersetzen die gleichnamigen Dateien im Repository.

YAML bleibt dabei, wie es war: Kommentare, Anführungszeichen und Reihenfolge bleiben erhalten. Ein neues englisches
Feld steht direkt hinter dem deutschen.

**Später mit Anmeldung:** Kommt ein Login, ersetzt eine Server-Funktion mit eigenem Schlüssel den Schlüssel im
Browser (bei TanzNetz die Supabase-Funktion `inhalte`). Der Editor bleibt dabei gleich, nur `veroeffentlichen.ts`
ändert sich.

## Technik

| Teil | Datei |
|---|---|
| Seite des Editors (Kopfleiste, Rahmen, Seitenleiste, Dialog), Seitenplan | `src/pages/bearbeiten/index.astro` |
| Regeln ohne Oberfläche: Textstellen finden, Änderungen anwenden (JSON/YAML), Hinweise | `src/lib/bearbeiten.ts` |
| Stand, Entwurf im Browser, Rückgängig | `src/scripts/bearbeiten/zustand.ts` |
| Texte auf der Seite finden und bearbeitbar machen | `src/scripts/bearbeiten/rahmen.ts` |
| Abschnitte, Karten und Felder: Auswahl, Ziehen, Pfeile, Ausblenden, Duplizieren, Löschen, Einfügen; baut Kopien und Neues auf der Seite nach | `src/scripts/bearbeiten/bloecke.ts` |
| Dasselbe ohne Oberfläche: was in `aufbau.json` und `texte.json` zu schreiben ist (je Aktion ein Schritt) | `src/scripts/bearbeiten/aufbau-daten.ts` |
| Eingefügte Felder: Arten, Vorschlagstexte, HTML (Website und Editor gleich) | `src/lib/felder.ts`, `src/components/Felder.astro`, `src/components/FreierAbschnitt.astro` |
| Formulare der Seitenleiste, Änderungsliste, Vorlage einer neuen Lektion | `src/scripts/bearbeiten/formular.ts` |
| Video-Fenster: Video, Standbild, Transkript mit Zeiten | `src/scripts/bearbeiten/studio.ts` |
| Videos auf der Seite: Knopf am Player, Vorschau, Transkript-Zeilen schreiben | `src/scripts/bearbeiten/videos.ts` |
| Hochgeladene Dateien im Browser (IndexedDB) | `src/scripts/bearbeiten/dateien.ts` |
| VTT und SRT lesen, VTT und Transkript schreiben (auch beim Bauen) | `src/lib/vtt.ts` |
| GitHub und Herunterladen | `src/scripts/bearbeiten/veroeffentlichen.ts` |
| Alles verbinden | `src/scripts/bearbeiten/editor.ts` |
| Knopf „Seite bearbeiten“ | `src/components/BearbeitenKnopf.astro` (Text in `texte.json` → `allgemein.bearbeiten`) |

- **Texte finden:** Die Seite lädt in einem `<iframe>` mit `data-bearbeiten-rahmen`. Dort setzt `Base.astro` an `<html>` `data-bearbeiten`. Damit gibt es keine Bewegung (`motionOk()` ist falsch), die Überschriften bleiben ungeteilt, und der Knopf ist ausgeblendet.
  - Zu jedem Text aus den drei Dateien sucht `rahmen.ts` das tiefste Element mit genau diesem Text.
  - Einen Text neben anderem (z. B. „← Technik-Bibliothek“) umhüllt es mit einem `<span>`.
  - Texte mit Platzhaltern erkennt es an ihrem Muster.
  - Gleicher Text an mehreren Stellen: Kopf und Fuß gehören zu „Alle Seiten“, sonst gewinnt, was laut Seitenplan zur Seite gehört (`bereiche`).
- **Verschiebbare Teile:** Abschnitte und Karten stehen in `src/settings/aufbau.json` (`abschnitte`, `listen.<name>`, `aus`). Die Ansicht holt die Reihenfolge mit `bloecke(seite, liste, ids)` aus `src/lib/aufbau.ts` (fehlende Ids hängt sie hinten an, unbekannte fallen weg) und setzt jeden Teil in `<Block>` (`src/components/Block.astro`). Der setzt `data-block`, `data-block-seite` und `data-block-liste`. Ein ausgeblendeter Teil wird zu `<template data-block-aus>`: auf der Website nicht zu sehen, im Editor packt `bloecke.ts` ihn aus und zeigt ihn blass. Neuer verschiebbarer Teil: Id in `aufbau.json` eintragen und in der Ansicht mit `bloecke()` und `<Block>` ausgeben.
- **Kopien, Gelöschtes, Eingefügtes** (Regeln ohne Datei in `src/lib/aufbau-regeln.ts`, geprüft im Test „Aufbau“):
  - Kopie `<id>--<n>`: sieht aus wie ihre Vorlage `<id>` (`vorlage` von `bloecke()`). Ihre Texte stehen unter eigenem Namen: eine Abschnittskopie als eigener Abschnitt `<id>--<n>` in `texte.json` (Texte mit `texteVon()` aus `src/lib/texte.ts`), eine Karte als Schlüssel `<id>--<n>_feld` statt `<id>_feld`. Die Karten eines kopierten Abschnitts stehen in `listen.<id>--<n>`. Die Ansicht rendert darum nach `vorlage` und liest die Texte über die Id.
  - Freier Abschnitt `neu-<n>`: Überschrift (`titel`) und Felder, ausgegeben von `FreierAbschnitt.astro`.
  - Felder: `felder.<abschnitt>` = `[{ id: 'feld-<n>', art, ziel? }]`, Texte im Abschnitt unter `feld-<n>` (Hinweis dazu `feld-<n>_titel`), ausgegeben von `<Felder>` am Ende des Abschnitts. Arten in `FELDARTEN` (`src/lib/felder.ts`); eine neue Art braucht dort Name, Vorschlagstext und HTML.
  - Gelöscht: Teile, die die Ansicht kennt, stehen in `weg` (auf der Website nur als `<template data-block-aus="weg">`, der Editor blendet sie aus). Kopien und Freies fallen beim Löschen ganz aus beiden Dateien.
  - Ein Teil mit `fest` an `<Block>` (`data-block-fest`) lässt sich nicht duplizieren, weil er Ids oder Bewegung nur einmal haben darf (Ansatzmodell, Mundraum).
  - Leere Texte (`h1`–`h4`, `p`, Kicker) blendet `global.css` auf der Website aus; so verschwindet ein gelöschter Text ohne Lücke.
- **Untertitel:** Eine `.vtt` ist im Editor `{ zeilen: [{ start, text }], schluss }` (`src/lib/vtt.ts`); geschrieben wird sie im Format von `scripts/beispielvideos/` (unverändert bleibt sie Zeichen für Zeichen gleich), dazu die `.txt` mit der alten ersten Zeile (`folgeDatei()` in `src/lib/bearbeiten.ts`). Die Seite des Editors bettet alle `.vtt` und die Liste der Dateien in `public/videos/` ein.
- **Neue Dateien:** Was es noch nicht gibt (neue Lektion, erstes Transkript), meldet `anmelden()` im Zustand an (Text `''`, Original `null`). Erlaubt sind nur die Muster `NEU_ERLAUBT` und `UPLOAD_ERLAUBT` (`src/lib/bearbeiten.ts`).
- **Videos auf der Lektionsseite** erkennt der Editor an `data-video-ort="<Lektion>|<Index>"` (`LektionView.astro`). Der Player liest seine Zeilen nach dem Ereignis `vp-zeilen` neu ein.
- **Neue Seite:** im Seitenplan von `src/pages/bearbeiten/index.astro` eintragen, mit Namen, Adressen und den Bereichen aus `texte.json`.
- **Neues Textfeld in Lektionen oder Wiki:** in `TEXTFELDER` eintragen. Auswahlfelder kommen nach `AUSWAHL`, Formate nach `FORMAT`, lesbare Namen nach `FELDNAME` (alle in `src/lib/bearbeiten.ts`).
- Die Bedienung des Editors ist ein deutsches Werkzeug. Ihre Texte stehen darum im Skript, nicht in `texte.json`.
- Der Editor steht nicht in der Sitemap (`astro.config.mjs`) und hat `noindex`.
- Test: `tests/bearbeiten.spec.ts`. Er prüft Schreiben, Klick und Strg+Klick in Links, Verschieben (Ziehen, Menüband), Ausblenden, Duplizieren, Löschen, Einfügen (Enter, Rücktaste), Videos (Transkript auf der Seite und im Video-Fenster, Austauschen, Standbild), eine neue Lektion mit Video und Untertiteln, Rückgängig, den Entwurf nach dem Neuladen, die Seitenleiste, die Suche, Veröffentlichen mit nachgestelltem GitHub, Herunterladen und axe.
