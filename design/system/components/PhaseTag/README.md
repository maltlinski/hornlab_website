# PhaseTag

Kennzeichnet, zu welcher der vier Phasen ein Inhalt gehört: understand, explore, train, apply.

**Der Verbraucher gibt:** `phase`, optional `lang="de"` und `outline`.

- Jede Phase hat Farbe **und** Form: understand Kreis (`phase-understand`), explore Raute im 45°-Winkel (`phase-explore`), train Quadrat (`phase-train`), apply Dreieck (`phase-apply`). Die Form trägt die Bedeutung für Menschen mit Farbfehlsichtigkeit; das Label steht immer dabei.
- Englische Labels sind Standard, auch auf der deutschen Seite, weil sie Teil der Kursstruktur sind. `lang="de"` nur in Fließtext-Erklärungen.
- `outline` auf Thumbnails oder getönten Flächen.
- Nie als Button verwenden; für die Navigation zwischen Phasen gibt es PhaseNav.
