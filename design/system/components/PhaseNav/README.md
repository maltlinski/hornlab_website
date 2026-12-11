# PhaseNav

Die durchklickbaren Kapitel einer Lektion: 01 understand, 02 explore, 03 train, 04 apply.

**Der Verbraucher gibt:** `current`, `done` (abgeschlossene Phasen), `onChange` und optional `lang`.

- Steht direkt unter dem Lektionstitel, über dem Video.
- Die aktuelle Phase hebt sich als `surface-raised`-Feld mit `shadow-sm` ab und trägt `aria-current="step"`.
- Abgeschlossene Phasen bekommen ein Häkchen in `success` und den Screenreader-Text „erledigt“.
- Immer alle vier Phasen zeigen, auch wenn eine Lektion eine Phase kurz hält. Reihenfolge nie ändern.
- Ab 560px Breite einspaltig untereinander stapeln (Aufgabe der Seite, nicht der Komponente).
