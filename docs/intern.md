# Übungsraum (interner Bereich)

Unter `/intern/` (englisch `/en/practice/`), Knopf „Übungsraum“ im Kopf der Website. Idee, Entwurf und die weiteren
Stufen: [design/entwuerfe/2026-12-interner-bereich/KONZEPT.md](../design/entwuerfe/2026-12-interner-bereich/KONZEPT.md).

**Stand Dezember 2026, Stufe 1:** Heute, Üben, Protokoll, Konto. Die Anmeldung ist gebaut, aber aus, weil es noch kein
Supabase-Projekt für hornlab gibt. Bis dahin ist der Übungsraum offen und das Protokoll bleibt im Browser.
Noch nicht gebaut: Begleitung, Team, Tonumfang, eigene Aufnahmen, Suche in den Transkripten, Erinnerung.

## Seiten

| Seite | Ansicht | Verhalten |
|---|---|---|
| Heute | `src/views/intern/HeuteView.astro` | `src/scripts/intern/heute.ts` |
| Üben und die Frage danach | `UebenView.astro` | `ueben.ts` |
| Protokoll | `ProtokollView.astro` | `protokoll.ts` |
| Konto | `KontoView.astro` | `konto-seite.ts` |
| Anmelden | `AnmeldenView.astro` | `anmelden.ts` |

Gemeinsam: Rahmen `src/layouts/Intern.astro` (Leiste, Lernpfad, Daten für die Skripte), Anfang jeder Seite
`src/scripts/intern/start.ts`, Regeln `src/lib/ueben.ts` (gelten für Build, Browser und Tests), Stile
`src/styles/intern.css`, Texte in `texte.json` unter `intern`. Die Zeichen in `src/components/InternIcon.astro` fehlen im
Designsystem noch.

Beim Üben: Leertaste hält an, Bild-ab oder Pfeil rechts geht weiter, Bild-auf oder Pfeil links zurück (so arbeiten auch
Blätterpedale). Der Bildschirm bleibt an, wo der Browser das kann. Geht die Seite in den Hintergrund, steht die Übung.
„Beenden“ fragt ab einer geübten Minute noch nach dem Gefühl. Gespeichert werden die Minuten, die wirklich liefen.

## Übungen und Tagespläne

Je Lektion eine Datei `src/content/ueben/<nummer>.yaml`. Fehlt sie oder ist die Lektion gesperrt, taucht die Lektion auf
„Heute“ nicht auf. Der Website-Editor bietet diese Dateien nicht an.

- `frage`, `antworten` (drei: gut, gemischt, noch nicht), `beispiel` für die Notiz
- `uebungen`: Video der Lektion (daraus Titel und Phase), `horn` ja/nein, `luft` (Treppe zeigt Luftgeschwindigkeit),
  `hinweis`, `takt` mit Wort, Sekunden und Stufe 0 bis 2
- `plaene`: `mit` und `ohne` Horn, je für 5, 12 und 20 Minuten: `"finden 2, halten 3"`

Der Build bricht ab, wenn die Minuten nicht aufgehen, eine Übung fehlt oder ein Plan „ohne“ das Horn enthält.

**Fachlich zu prüfen** (Vorschläge, bisher nicht vom Methodenteam oder aus der Physiotherapie bestätigt): alle Übungen,
Zeiten und Hinweise in diesen Dateien, dazu die Schmerzregel. Sie lautet: Wer Schmerz oder Taubheit notiert, bekommt
heute eine Pause und drei Tage lang Pläne ohne Horn (`SCHONTAGE` in `src/lib/ueben.ts`).

## Wo das Protokoll liegt

`src/scripts/intern/speicher.ts` beschreibt den Speicher, es gibt zwei Fassungen:

- **Browser** (jetzt): `localStorage`, Schlüssel `hornlab-uebungsraum`. Nichts geht an einen Server. Löscht der Browser
  seine Daten, ist das Protokoll weg; unter „Konto“ gibt es eine Sicherung zum Herunterladen und Einlesen.
- **Konto** (`konto.ts`, Supabase): Tabellen `lernstand` und `uebungsprotokoll`. Jede Person liest und schreibt nur ihre
  eigenen Zeilen, das regelt die Datenbank. Schmerz und Zustand des Ansatzes sind Gesundheitsdaten: Ohne Einwilligung
  nimmt die Datenbank keinen Eintrag an, der Widerruf löscht alle. Üben ohne Speichern geht immer.

Wer schon im Browser geübt hat, lädt dort vor dem Umstieg die Sicherung herunter und liest sie im Konto ein.
Nach dem Einschalten der Konten zeigt die Website das Browser-Protokoll nicht mehr an, also vorher Bescheid geben.

## Konten einschalten

Vorher klären: vollständige Datenschutzerklärung mit Verantwortlichen, Supabase als Auftragsverarbeiter und
Gesundheitsdaten; bei Verkauf außerdem, ob der Kurs unter das Fernunterrichtsschutzgesetz (FernUSG) fällt.

1. Bei Supabase ein Projekt in der EU anlegen, Vertrag zur Auftragsverarbeitung abschließen.
2. `supabase/migrations/20261222000000_uebungsraum.sql` im SQL Editor ausführen, danach `supabase/pruefen.sql`. Die
   letzte Zeile muss „Alle Prüfungen bestanden“ heißen.
3. Authentication: neue Anmeldungen (Sign-ups) ausschalten, Personen lädt das Team ein. In den E-Mail-Vorlagen „Magic
   Link“ den Code einsetzen: `{{ .Token }}`. Eigenen Mailversand (SMTP) eintragen, der eingebaute reicht nur zum Testen.
4. Projekt-URL und öffentlichen Schlüssel („publishable“ oder „anon“) in `src/settings/konto.ts` eintragen oder beim Build
   als `PUBLIC_SUPABASE_URL` und `PUBLIC_SUPABASE_ANON_KEY` setzen. Nie den geheimen Schlüssel.
5. Den Absatz zum Übungsraum im Datenschutz ersetzen; der jetzige verschwindet, sobald Konten an sind.

**Kein Kursschutz:** Die Anmeldung schützt das Protokoll, nicht die Videos. `public/videos/` und das Repository sind
öffentlich. Bezahlte Videos brauchen einen geschützten Speicher.

## Tests

`tests/intern.spec.ts` prüft Regeln und Abläufe ohne Konto. Die Fassung mit Konto wurde im Dezember 2026 von Hand gegen
eine echte Datenbank mit PostgREST geprüft (Anmeldung dabei nachgestellt), nicht gegen Supabase selbst. Nach Schritt 4
einmal ganz durchspielen: anmelden, üben, speichern, löschen, Einwilligung widerrufen, Konto löschen.
