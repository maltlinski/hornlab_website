# LessonCard

Eine Lektion in der Technik-Bibliothek und im Lernpfad: Nummer, Titel, Phase, Dauer, Status.

**Der Verbraucher gibt:** `number`, `title`, optional `phase`, `duration`, `status`, `image`, `href`, `lockedHint` und eine Beschreibung als `children`.

- Nummern im Format `00`, `01.1`, `02.3` in `numeral` (IBM Plex Mono). Video 0 ist immer `00`.
- Ohne Thumbnail zeigt die Karte die Nummer groß auf `surface-sunken`. Das ist gewollt, kein Platzhalter.
- `status="locked"`: 45°-Schraffur in `line-strong`, Schloss und ein Satz, wann sie frei wird („Wird nach Lektion 01 freigeschaltet.“). Gesperrte Karten sind kein Link.
- `status="new"` höchstens für die nächste freigeschaltete Lektion, `done` mit Häkchen in `success`.
- Beschreibung: ein Satz, der das Konzept nennt, kein Versprechen („Ohne Dichtung kein konstanter Druck im Mundraum.“).
- Im Raster mit `space-4` bis `space-5` Abstand, mindestens 240px breit.
