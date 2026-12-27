hornlab ist ein Online-Kurs für funktionales Horntraining. Die Methode denkt das Hornspielen vom Mundraum aus: Die Tonhöhe entsteht über die Luftgeschwindigkeit, die Zunge dichtet an den Backenzähnen ab, die Lippen bleiben passive Membran. Das Design folgt derselben Haltung: **ein Labor für den Körper.** Präzise wie ein Versuchsprotokoll, ruhig wie ein Physiotherapie-Studio, hell und sachlich. Die Marke steht für die Methode, nicht für eine Person.

## Grundsätze

1. **Methode vor Person.** Gesichter und Namen gehören auf „Über uns“ und „Menschen hinter der Technik“. Startseite, Kurs und Wiki zeigen Konzepte, Querschnitte und Übungen.
2. **Ruhe vor Reiz.** Viel `surface`, wenige Farbflächen, eine Hauptaktion pro Ansicht. Nichts blinkt, nichts drängt.
3. **Zeigen statt behaupten.** Das Visual ist der Kern jeder Erklärung (Hook → Visual → Spür-Moment). Text begleitet, er ersetzt das Bild nicht.
4. **Physik ist glaubwürdig, nicht kühl.** Messwerte, Winkel und Nummern stehen in IBM Plex Mono; alles andere bleibt warm und rund.
5. **Die 45°-Achse.** Zunge (nach hinten oben) und Kiefer (nach vorne unten) arbeiten im 45°-Winkel. Dieser Winkel ist das einzige grafische Prinzip neben der Viertelscheibe des Schallbechers: in der Schraffur gesperrter Inhalte, in der Raute der Phase explore, in Illustrationen. Nie als schräg gestellter Text oder Deko-Streifen.

## Inhalt und Sprache

- **Zweisprachig, Deutsch zuerst.** Jede Seite gibt es auf Deutsch und Englisch. Die vier Phasen heißen in beiden Sprachen `understand`, `explore`, `train`, `apply` (klein, englisch), weil sie Teil der Kursstruktur sind.
- **Du-Form**, Präsens, aktive Verben. Kurze Sätze, ein Gedanke pro Satz.
- **Sachlich wie ein Physiotherapeut.** Beschreiben, was passiert, nicht versprechen, was es bringt. Keine Superlative, keine Ausrufezeichen, kein Emoji, keine Dringlichkeit („Nur noch heute“).
- **Der Name** ist immer `hornlab`: ein Wort, klein, auch am Satzanfang und im Englischen. Nie „Horn Lab“, „HornLab“ oder „HORNLAB“ im Fließtext.
- **Fachbegriffe** konsequent gleich: Zungendichtung (tongue seal), Mundraum (oral cavity), Luftmenge (air volume), Luftgeschwindigkeit (air speed), Naturtöne (partials), passive Membran (passive membrane). Neue Begriffe beim ersten Auftreten erklären und im Wiki verlinken.
- **Es darf anfangs blöd klingen.** Übungstexte dürfen das sagen. Klang ist in den ersten Lektionen kein Maßstab; die Texte lenken auf das Spüren, nicht auf das Hören.
- **Zahlen und Einheiten** in `data`: „45°“, „3:40 min“, „Naturton 8“. Lektionsnummern immer zweistellig: `00`, `01.1`.

Beispiele:

| Gut | Nicht so |
|---|---|
| Hornspielen schneller richtig lernen. | Werde in 30 Tagen zum Hornprofi! |
| Die Tonhöhe ändert sich über die Luftgeschwindigkeit, nicht über die Lippenspannung. | Unser revolutionäres System verändert alles. |
| Spiel mit deinem Körper, nicht gegen ihn. | Entfessle dein volles Potenzial. |
| Wird nach Lektion 01 freigeschaltet. | Upgrade jetzt, um diesen Inhalt zu sehen! |

## Farbe

Die Farben kommen aus dem Logo: **Blau** (#438AC3), **Orange** (#DE9A38) und das **Schwarz** der Wortmarke (#1C1C1C) auf fast weißem Grund. Klar und flach wie eine Vektorgrafik: Flächen in einer Farbe, Linien mit runden Enden, keine Verläufe. Jede Farbe hat eine Rolle; die Rolle entscheidet, nicht der Geschmack.

| Farbe | Steht für | Fläche | Schrift | Getönt | Anteil einer Ansicht |
|---|---|---|---|---|---|
| Blau | das Labor: Handeln, Luft, Physik | `action`, `air` | `action-ink`, `air-ink` | `action-soft`, `air-soft` | etwa 10 % |
| Orange | das Horn | `brass` | `brass-ink` | `brass-soft` | etwa 8 % |
| Schwarz | Schrift, dunkle Flächen | `surface-inverse` | `ink` | – | Text und wenige Flächen |

Der Rest ist Grund und Schrift: `surface` (etwa 60 %), `surface-raised`, `surface-sunken`, `ink`, `ink-muted`.

- Seiten stehen auf `surface`. Karten, Video-Rahmen und Navigation auf `surface-raised` mit einer Haarlinie in `line`. Abschnitte zum Absetzen auf `surface-sunken`.
- Text in `ink`; Beschreibungen in `ink-muted`; Metadaten in `ink-subtle`. Alle drei halten mindestens 4,5:1 auf `surface` und `surface-raised`.
- **Blau ist die Farbe der einen Hauptaktion**: Primary-Button in `action` (eine Stufe dunkler als das Logo-Blau, damit weiße Schrift 4,5:1 hält), aktuelle Station im Lernpfad, Phase train. Text darauf in `on-action`. Links in `action-ink`.
- **Das Logo-Blau selbst** (`air`) ist Linie und Fläche: Luftströme, Diagramme, Spür-Momente (`air-soft`), Illustrationen.
- **Orange ist nie Schrift auf hellem Grund** (2,4:1). Für Orange als Text gibt es `brass-ink`. Auf einer `brass`-Fläche steht `on-brass`. Der Token heißt weiter `brass`, weil Orange für das Horn steht.
- **Dunkle Flächen** (`surface-inverse`) im Schwarz des Logos: Fuß, Leiste der Lektion, Video-Bühne.
- **Status** ist von der Marke getrennt: `success` ist blaugrün, `danger` ist kühles Karmin. So unterscheiden sie sich auch bei Rot-Grün-Schwäche, und ein Fehler sieht nie wie die Hauptaktion aus. Status trägt immer ein Wort und ein Icon, nie nur Farbe.
- Die Stufen (`paper-*`, `stone-*`, `fog-*`, `graphite-*`, `blue-*`, `orange-*`, `teal-*`, `crimson-*`) sind Rohwerte. Komponenten und Seiten verwenden nur die semantischen Namen.

### Phasen

Jede Phase hat eine Farbe und eine Form, damit sie ohne Farbe erkennbar bleibt.

| Phase | Form | Glyphe | Fläche |
|---|---|---|---|
| understand | Kreis | `phase-understand` (helles Blau) | `air-soft` |
| explore | Raute (45°) | `phase-explore` (Orange) | `brass-soft` |
| train | Quadrat | `phase-train` (Blau) | `action-soft` |
| apply | Dreieck | `phase-apply` | `surface-sunken` |

### Übungsmodus (dunkles Theme)

Die Marke ist hell. Das dunkle Theme `dark` ist ein Arbeitsmodus für den Kursbereich: Video im Vollbild, Üben am Abend, Notenpult-Tablets. Startseite, Wiki und Marketing bleiben hell. Alle semantischen Tokens haben dunkle Werte; wer sie verwendet, bekommt das Theme über `data-theme="dark"` ohne weitere Arbeit.

## Typografie

Drei Familien, drei Aufgaben:

- **Outfit** (`display`) für Überschriften, Buttons und Navigation. Rund, geometrisch, Medium (500) als Normalfall.
- **Figtree** (`text`) für alles, was man länger liest: Erklärungen, Wiki, FAQ. Offener als Outfit und bei 17px angenehm zu lesen, auch mit langen deutschen Komposita.
- **IBM Plex Mono** (`mono`) für die Labor-Stimme: Rubriken (`eyebrow`), Messwerte (`data`), Lektionsnummern (`numeral`), Video-Zeiten (`timecode`).

Regeln:

- Fließtext in `body` (17/28), höchstens `measure` (68 Zeichen) breit. Einleitungen in `lead`.
- Überschriften in `heading-1` bis `heading-4`; der Hero-Satz einer Seite in `display-xl` oder `display-l`. Auf schmalen Bildschirmen gelten die Mobilgrößen aus den Notizen der Stile; im Web mit `clamp()` zwischen beiden Werten skalieren.
- `eyebrow` in Versalien mit 0,08em Sperrung, Farbe `ink-muted` oder `brass-ink`. Format: „LEKTION 02 · TRAIN“.
- Überschriften mit `text-wrap: balance`, Absätze mit `text-wrap: pretty`, Silbentrennung mit `hyphens: auto` und korrektem `lang`-Attribut (`de` oder `en`).
- Keine Kursivschnitte, keine Unterstreichung außer bei Links im Fließtext, kein Fettdruck über 600.
- Die Schriften kommen von Google Fonts (variable Schnitte); die Einbindung steht am Anfang von `components/bundle.css`.

## Raum und Layout

- 4px-Raster. Abstände nur aus `space-0` bis `space-10`.
- Inhalt höchstens `container` (1200px) breit, 12 Spalten, Gutter `space-5` (mobil `space-4`).
- Abschnitte atmen: `space-9` zwischen Abschnitten (mobil `space-8`), `space-7` zwischen Abschnittsüberschrift und Inhalt, `space-10` vor und nach dem Hero.
- Karten innen `space-5`, große Flächen `space-6`.
- Touch-Flächen mindestens `control-m` (44px). Navigation `nav-height`.

## Form, Linie, Tiefe

- Klar wie eine Vektorgrafik: kleine Radien, Karten `radius-lg`, Thumbnails `radius-md`, Felder und Tags `radius-sm`, Buttons und Phasen-Tags `radius-pill`.
- **Linien vor Schatten.** Ruhende Flächen trennt eine Haarlinie in `line`. Schatten sind knapp und kühl: `shadow-sm` nur auf `surface-sunken`, `shadow-md` bei Hover (dazu wird der Rand `line-control`), `shadow-lg` nur für Dialoge.
- **Der Strich des Logos**: kräftige Linien mit runden Enden und Ecken (`stroke-linecap: round`, `stroke-linejoin: round`) in `air` und `brass`. So zeichnen Illustrationen, Cover und Diagramme.
- Keine Verläufe, keine Glas-Effekte, keine farbigen Ränder an einer Kartenseite.
- **Die Viertelscheibe** (Schallbecher von der Seite) ist das zweite grafische Element: oben rechts auf Zielgruppen-Karten, als Klangfront (Viertelbögen als Strich) im Cover. Höchstens eine pro Fläche.

## Bildsprache

- **Illustration** ist die Hauptsprache: reduzierte Querschnitte von Mundraum, Zunge, Kiefer und Horn. Linien in `ink` mit 2px (bei 24px-Raster 1,75px), Flächen und Striche in `brass` (Instrument), `action` (Muskulatur, Bewegung) und `air` (Luftstrom), Striche mit runden Enden wie im Logo. Keine anatomischen Fotos, kein Realismus.
- **Video**: heller, neutraler Hintergrund (nah an `surface`), natürliches Licht, nah am Gesicht und Mundstück, ruhige Kamera. Keine Bühnen- oder Konzertoptik. Untertitel in `body-s` auf `surface-inverse` mit 85 % Deckkraft.
- **Thumbnails**: Standbild aus dem Video oder die Lektionsnummer groß auf `surface-sunken`; kein Text im Bild außer der Nummer.
- Fotos von Menschen nur auf „Über uns“ und „Menschen hinter der Technik“.

## Bewegung

- Bewegung erklärt, sie schmückt nicht. Animationen zeigen Luftströme, Zungenhub, Druckaufbau, und zwar langsam: `duration-explain` mit `ease-in-out`.
- Interface-Übergänge: `duration-fast` für Farbe, `duration-base` für Hover und Tabs, `duration-slow` für den Lernpfad; Kurve `ease-standard`, Erscheinen mit `ease-out`.
- Nichts bewegt sich von selbst, außer ein Video läuft. Einzige Ausnahme ist das Maskottchen Horni, das leicht schwebt und ab und zu von sich aus etwas tut (`assets/Horni`). `prefers-reduced-motion` schaltet alle Übergänge ab; Erklär-Animationen zeigen dann den Endzustand mit Pfeilen.

## Zustände

- **Hover**: Karten heben sich um 2px mit `shadow-md`; Primary wird `action-hover`; Secondary bekommt einen `ink`-Rand.
- **Fokus**: 2px Abstand, dann 2px Ring in `focus` (Schwarz hell, Hellgrau dunkel). Hält auf jeder Fläche mindestens 3:1. Nie entfernen.
- **Gesperrt**: 45°-Schraffur in `line-strong`, Schloss-Icon, ein Satz, wann es frei wird. Kein ausgegrautes Element ohne Erklärung.
- **Erledigt**: Häkchen in `success` und das Wort „Erledigt“.
- **Deaktiviert**: `surface-sunken` mit `ink-subtle`, nur mit Begründung daneben.

## Ikonografie

- Ein eigenes Set unter `assets/Icons`: 24px-Raster, Strich 1,75px, runde Enden und Ecken, eine Farbe (`ink`, in SVG-Dateien als #1C1C1C). Methoden-Icons: Luft, Zungendichtung, 45°-Winkel, Klang. Interface-Icons: Play, Pfeil, Schloss, Häkchen.
- Für weitere Interface-Icons Lucide verwenden (Strich auf 1,75 setzen). Methoden-Icons immer selbst zeichnen, im selben Stil.
- Icons stehen neben einem Wort, außer Play auf Thumbnails. Kein Emoji, auch nicht in Social Media.

## Logo

Das Zeichen ist ein Erlenmeyerkolben aus zwei Strichen mit runden Enden: links Orange (`logo-orange`, das Horn), rechts Blau (`logo-blue`, das Labor). Zwischen beiden bleibt eine schmale Fuge. Daneben steht die Wortmarke „hornlab“ als Pfad: „horn“ in `ink`, „lab“ in Blau.

- Farbig auf hellem Grund, `inverse` auf `surface-inverse` („horn“ wird hell, die Striche bleiben farbig), `mono` für einfarbige Anwendungen.
- Schutzzone: halbe Zeichenhöhe rundum. Mindestgröße 20px (Zeichen), 24px (mit Wortmarke).
- App-Icon: Zeichen auf `surface-inverse` oder Weiß in einem abgerundeten Quadrat. Favicon: Zeichen ohne Grund, mit kräftigerem Strich, damit es bei 16px scharf bleibt.
- Animation: Ein Horn zeichnet sich in Orange, wird in Blau zum Kolben und teilt sich in das Logo (2,6 s). Sie läuft einmal groß beim ersten Aufrufen und am Zeichen, wenn man mit der Maus darüberfährt, nie in Schleife; bei „Bewegung reduzieren“ nicht.
- Nicht verzerren, drehen, umfärben, trennen, mit Effekten versehen oder in Versalien setzen. Die Wortmarke nicht aus einer Schrift nachsetzen.
- Dateien: `assets/Logos` (`hornlab-logo*.svg` mit Wortmarke, `hornlab-mark*.svg` nur das Zeichen, App-Icons, `hornlab-favicon.svg`).

## Barrierefreiheit

- Text mindestens 4,5:1, große Schrift und bedeutungstragende Linien, Icons und Ränder mindestens 3:1, in beiden Themes. Alle Paare in den Notizen der Tokens sind geprüft.
- Bedeutung nie nur über Farbe: Phasen haben Formen, Status hat Wort und Icon.
- Jedes Video hat Untertitel in beiden Sprachen und ein Transkript.
- Volle Tastaturbedienung, sichtbarer Fokus, `aria-current` für die aktuelle Phase und Station.

## Komponenten

Die Komponenten liegen in `components/bundle.js` als `window.HornLab` (React 18), die Stile in `components/bundle.css`, die Werte in `tokens.css`. Jede Komponente hat eine Richtlinie unter `components/<Name>/README.md`.

- `Logo`: Zeichen und Wortmarke (Pfade).
- `Button`: primary (eine pro Ansicht), secondary, quiet.
- `PhaseTag` und `PhaseNav`: die vier Phasen einer Lektion.
- `LessonCard` und `PathProgress`: Technik-Bibliothek und Lernpfad.
- `FeelCue`: der Spür-Moment am Ende jeder Erklärung.
- `AudienceCard`: die drei Einstiege der Startseite.
