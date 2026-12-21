# Button

Startet eine Handlung; Verb zuerst, Satzanfang groß, kein Ausrufezeichen: „Mit Video 0 beginnen“, „Selbsttest starten“.

**Der Verbraucher gibt:** `children` (Beschriftung), `variant`, `size`, optional `icon` und `href` (macht einen Link daraus).

- `primary` (`action` mit `on-action`) höchstens einmal pro Ansicht: für das, wofür die Seite da ist.
- `secondary` (Rand `line-control`) für die zweite Option daneben.
- `quiet` für Weiterführendes im Text, etwa der Verweis aufs Übungsvideo nach einem Spür-Moment.
- `size="l"` nur im Hero. Standard ist `m` (`control-m`, 44px Touch-Fläche).
- `icon="play"` startet ein Video, `icon="arrow"` führt zu einer anderen Seite. Keine anderen Icons.
- Deaktiviert nur, wenn daneben steht, warum. Gesperrte Lektionen sind Karten, keine deaktivierten Buttons.
