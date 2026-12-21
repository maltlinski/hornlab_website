# PathProgress

Der empfohlene Lernpfad als Reihe von Stationen: erledigt, aktuell, gesperrt.

**Der Verbraucher gibt:** `steps` mit `label`, `status` und optional `number`.

- Der Pfad beginnt immer bei `00` (physikalische Grundlagen); einen früheren Einstieg gibt es nicht.
- Erledigt: gefüllter Knoten in `ink` mit Häkchen, die Linie dahinter durchgezogen. Aktuell: Ring in `action` mit `action-soft`-Hof. Gesperrt: gestrichelter Ring mit Schloss.
- Höchstens sechs Stationen sichtbar; bei mehr den Ausschnitt um die aktuelle Station zeigen.
- Screenreader hören zu jeder Station den Status („aktuell“, „erledigt“, „gesperrt“).
