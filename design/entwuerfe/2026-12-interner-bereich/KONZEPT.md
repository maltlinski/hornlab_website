# Interner Bereich: Konzept und Entwurf

Stand 22. Dezember 2026. Stufe 1 (Heute, Üben, Protokoll, Konto) ist gebaut, siehe
[docs/intern.md](../../../docs/intern.md); alles Weitere ist Vorschlag. Zum Durchklicken: `index.html` in diesem Ordner öffnen, oder
`node einzeldatei.mjs <ziel.html>` packt alles in eine Datei. Alle Personen, Messwerte und Rückmeldungen sind Beispiele,
Kamera und Mikrofon sind nur angedeutet.

## Idee: ein Übungsraum, keine Kursverwaltung

Die Website erklärt die Methode. Der interne Bereich beantwortet jeden Tag eine Frage: **Was übe ich heute?** Die
Umstellung passiert in kurzen täglichen Übungen, deshalb steht das Üben vorn und die Videothek dahinter.

| Bereich | Aufgabe |
|---|---|
| **Heute** | Plan nach Zeit, Zustand des Ansatzes und Dienst. Ein Tipp, dann läuft die Übung. |
| **Üben** | Dunkel und groß, für Tablet oder Handy auf dem Notenpult. Die Atmung läuft als Treppe der Luftgeschwindigkeit. |
| **Kurs** | Lernpfad in der Leiste links, was bis zur nächsten Lektion fehlt, Suche in allen Transkripten. |
| **Protokoll** | Spüren statt Punkte, Tonumfang vom Nullpunkt aus, eigene Aufnahmen im Vergleich. |
| **Begleitung** | Aufnahme mit einer Frage schicken, Antwort an der genauen Stelle. |
| **Konto** | Zugang, Freigaben, Erinnerung, Daten laden und löschen. |
| **Team** | Wartende Aufnahmen, Schmerzmeldungen zuerst, Teilnehmende. Der Website-Editor zieht mit hierher. |

Zwei andere Aufteilungen wären möglich. Eine *Kursplattform* (Startseite = Lektionsliste) ist schneller gebaut, hilft aber
nicht beim täglichen Üben. Eine reine *Betreuungsplattform* passt nur zu den Profis.

## Gestaltung

- Dieselbe schwarze Leiste wie in der Lektion, darin der Lernpfad (Wunsch aus dem Editor: „Lernpfad gern auf linke Seite“).
- Der Strich des Logos trägt die Information: Übungszeit, Atemkurve und Tonumfang sind Striche mit runden Enden, ihre
  Länge ist immer ein Messwert.
- Orange und Blau treffen sich am Nullpunkt: unten der Kiefer, oben die Zunge, wie im Ansatzmodell.
- Auf dem Handy vier Reiter unten.

## Was die Recherche geändert hat

| Befund | Folge im Entwurf |
|---|---|
| 59 % von 585 Orchesterbläser:innen (Blech) berichten Ansatzstörungen. Verkrampfungen kamen nach einer früheren Ansatzumstellung 2,4-mal so häufig vor [1]. Das belegt keine Ursache, trifft aber genau die Zielgruppe „Profis“. | Vor jedem Üben: frisch, müde, tut weh. Müde kürzt und nimmt das Horn heraus, Schmerz stoppt und meldet sich bei der Betreuung. |
| Übungen im Wechsel wurden bei zehn Klarinettist:innen besser bewertet als am Stück [2]. Für Blech ist das nicht belegt. | Kurze Runden im Wechsel als Vorgabe, vom Team je Lektion einstellbar. |
| Wer selbst entscheidet, wann Rückmeldung kommt, behält Bewegungen besser (29 Studien) [3]. | Aufnahmen auf Abruf mit eigener Frage statt fester Abgabetermine. |
| Video hin, Video zurück ist bei ArtistWorks das Kernmodell, je nach Tarif mit begrenzter Zahl [4]. | Kontingent im Monat und zugesagte Antwortzeit. Anders als dort bleiben Aufnahmen privat. |
| Gerissene Serien können Menschen vom Verhalten abbringen [5]. | Keine Streaks, keine Punkte. Pausen sind sichtbar und in Ordnung. |
| Physio-Apps verbinden Schmerzabfrage und Bewegungsmessung per Kamera, teils ohne Videoupload [6]. Die Gesichtserkennung MediaPipe läuft im Browser und liefert Werte für Kieferöffnung und Kiefervorschub (`jawOpen`, `jawForward`) [7]. | Kieferspiegel an der 45°-Linie. Die Zunge sieht er nicht. Ob er mit Mundstück genau genug ist, muss ein Prototyp zeigen. |
| Tonhöhe lässt sich im Browser messen (z. B. `pitchy`, MIT) [8]. | Tonumfang wird gemessen statt getippt. In den ersten Lektionen keine Tonhöhenanzeige: Klang ist dort kein Maßstab. |
| MRT-Filme zeigen bei Elite-Hornist:innen, wie sich die Zunge zu hohen Tönen hebt [9]. | Rechte an solchen Filmen für `understand` anfragen. Das wäre der stärkste Beleg für die Methode. |
| KI-Tutoren: In einer Studie mit 2.379 Studierenden sank mit Zugang die Beschäftigung mit dem Kursmaterial [10]. | Kein Chatbot. Die Suche führt zur Stelle im Video, die Einschätzung bleibt beim Menschen. |

Dazu zwei praktische Dinge: Ein Bluetooth-Blätterpedal steuert die Übung (im Entwurf: Bild-ab, Bild-auf, Pfeile,
Leertaste), das Horn bleibt in der Hand. Und der Bildschirm bleibt beim Üben an, das geht auf dem iPhone auch in der
installierten Web-App seit iOS 18.4 [11].

## Reihenfolge

1. **Anmelden, Lernstand, Heute, Üben, Protokoll.** Damit ist der Kurs täglich benutzbar.
2. **Begleitung und Team.** Aufnahmen, Antworten mit Zeitmarken, Schmerzmeldung.
3. **Messen.** Tonumfang per Mikrofon, danach der Kieferspiegel als Versuch.
4. **Später, wenn gefragt:** gemeinsame Übungszeiten, Fallsammlung aus freigegebenen Aufnahmen.

Bewusst nicht: Forum, Ranglisten, Abzeichen, automatische Noten für den Klang.

## Technik und Recht

- **Videos schützen.** Repository und Website sind öffentlich, alles in `public/videos/` kann jeder laden. Bezahlte Videos
  brauchen einen eigenen Speicher mit ablaufenden Links.
- **Konten:** wie bei der TanzNetz-Website mit Supabase, Zugriff je Zeile geregelt, Server in der EU.
- **Gesundheitsdaten:** Schmerzangaben sind besonders geschützt (Art. 9 DSGVO). Ausdrückliche Einwilligung, standardmäßig
  privat, Löschen mit einem Klick, Aufnahmen nach Frist automatisch weg.
- **Fernunterricht:** Betreute Online-Kurse mit Lernkontrolle können heute eine ZFU-Zulassung brauchen, sonst ist der
  Vertrag nichtig (BGH, 12.06.2025, III ZR 109/24) [12]. Das Kabinett hat am 2. Dezember 2026 beschlossen, das Gesetz
  aufzuheben, vorgesehen zum 1. Juli 2027. Bundestag und Bundesrat haben noch nicht entschieden [13]. Beides nur aus
  Suchergebnissen, die Originale waren von hier nicht erreichbar. Vor dem Verkauf anwaltlich klären.

## Offen

- Wie bekommt man Zugang: Einmalkauf, Zeitraum oder Abo? Wer betreut, und wie viele Aufnahmen im Monat sind leistbar?
- Fachlich prüfen (Methodik, Physiotherapie): Übungspläne, Freischaltregel, Verhalten bei „müde“ und „tut weh“.
- Im Kurs steht als Notiz, dass noch „Atmung etc.“ fehlt. Der Lernpfad im Entwurf zeigt die heutigen sechs Lektionen.

## Quellen

Studien 1, 2, 3, 9 über PubMed bzw. PMC.

1. Steinmetz u. a. 2014, [10.1007/s00420-013-0923-4](https://doi.org/10.1007/s00420-013-0923-4)
2. Carter und Grahn 2016, [PMC4989027](https://pmc.ncbi.nlm.nih.gov/articles/PMC4989027)
3. Wang u. a. 2025, [10.3390/bs15091291](https://doi.org/10.3390/bs15091291)
4. [ArtistWorks: How it works](https://artistworks.com/how-it-works)
5. Zu Silverman und Barasch 2023: [Psychology Today](https://www.psychologytoday.com/us/blog/ulterior-motives/202306/how-broken-streaks-sap-motivation)
6. [Exer Health](https://apps.apple.com/app/id1505858367)
7. [MediaPipe, Liste der Werte](https://raw.githubusercontent.com/google-ai-edge/mediapipe/master/mediapipe/tasks/cc/vision/face_landmarker/face_blendshapes_graph.cc)
8. [pitchy](https://github.com/ianprime0509/pitchy)
9. Iltis u. a. 2015, [10.1186/s40734-015-0027-2](https://doi.org/10.1186/s40734-015-0027-2); 2024, [10.21091/mppa.2024.04020](https://doi.org/10.21091/mppa.2024.04020)
10. [IZA DP 18989](https://docs.iza.org/dp18989.pdf), Oktober 2026
11. [Progressier: Screen Wake Lock](https://progressier.com/pwa-capabilities/screen-wake-lock)
12. [anwalt.de zum Urteil](https://www.anwalt.de/rechtstipps/bgh-vom-12-06-25-zfu-zulassung-beim-online-coaching-vertrag-fehlt-vertrag-ist-nichtig-kursgeld-zurueck-zu-bezahlen-250050.html)
13. [BMBFSFJ: Aufhebung des Fernunterrichtsschutzgesetzes](https://www.bmbfsfj.bund.de/bmbfsfj/aktuelles/alle-meldungen/bundeskabinett-beschliesst-aufhebung-des-fernunterrichtsschutzgesetzes-301468)
