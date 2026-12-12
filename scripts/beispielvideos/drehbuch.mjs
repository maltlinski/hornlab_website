/**
 * Drehbuch der Beispielvideos (Mockup) für die Lektionen 00 und 01.
 * Je Video: Sprechertext mit Zeiten (wird zu Untertiteln/Transkript .vtt und .txt), Szene und „Spuren“:
 * Werte über die Zeit als [[sekunde, wert], …], weich übergeblendet (spur()). Bild und Ton lesen dieselben Spuren,
 * darum passen Transkript, Bild und Ton zusammen. Erzeugen: npm run videos:beispiel (scripts/beispielvideos/erzeugen.mjs).
 * Echte Videos ersetzen später die Dateien in public/videos/ – samt eigener .vtt-Dateien.
 */

/** Wert einer Spur zur Zeit t: Zahl, oder Stützpunkte [[t, v], …] mit weichem Übergang (smoothstep). */
export function spur(k, t, standard = 0) {
  if (k == null) return standard;
  if (typeof k === 'number') return k;
  if (!k.length) return standard;
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    const [t0, v0] = k[i - 1];
    const [t1, v1] = k[i];
    if (t < t1) {
      const x = (t - t0) / (t1 - t0);
      return v0 + (v1 - v0) * x * x * (3 - 2 * x);
    }
  }
  return k[k.length - 1][1];
}

/** Atemphasen [art, von, bis, tempo] → Rauschen (Lautstärke, Helligkeit) für den Ton. Aufeinanderfolgendes Ausatmen ohne Pause. */
function atemTon(phasen) {
  const STAERKE = { ein: 0.1, ruhig: 0.26, langsam: 0.18, schnell: 0.36 };
  const HELL = { ein: 0.12, ruhig: 0.45, langsam: 0.3, schnell: 0.8 };
  const rauschen = [], hell = [];
  phasen.forEach(([art, von, bis, tempo = 'ruhig'], i) => {
    const key = art === 'ein' ? 'ein' : tempo;
    const vorher = phasen[i - 1], nachher = phasen[i + 1];
    const anschlussVorn = art === 'aus' && vorher?.[0] === 'aus' && vorher[2] === von;
    const anschlussHinten = art === 'aus' && nachher?.[0] === 'aus' && nachher[1] === bis;
    if (!anschlussVorn) { rauschen.push([von, 0]); hell.push([von, HELL[key]]); }
    rauschen.push([von + (anschlussVorn ? 0.5 : 0.4), STAERKE[key]], [bis - (anschlussHinten ? 0 : 0.4), STAERKE[key]]);
    hell.push([von + 0.5, HELL[key]], [bis, HELL[key]]);
    if (!anschlussHinten) rauschen.push([bis, 0]);
  });
  return { rauschen, hell };
}

const atem00 = [['ein', 12, 16], ['aus', 16, 26], ['ein', 26, 30], ['aus', 30, 40], ['ein', 40, 44], ['aus', 44, 54]];
const atem01 = [
  ['ein', 12, 16], ['aus', 16, 22, 'langsam'], ['aus', 22, 28, 'schnell'],
  ['ein', 28, 32], ['aus', 32, 38, 'langsam'], ['aus', 38, 44, 'schnell'],
  ['ein', 44, 48], ['aus', 48, 51, 'langsam'], ['aus', 51, 54, 'schnell'],
];

export const VIDEOS = [
  {
    datei: '00-1', nummer: '00.1', phase: 'understand', szene: 'mundraum', dauer: 62,
    text: [
      [0, 5, 'Video 00.1: Wie entsteht ein Ton?', 'Video 00.1: How is a note made?'],
      [5, 11, 'Hier siehst du den Mundraum im Querschnitt: Gaumen, Zunge, Kiefer und vorne das Mundstück.', 'Here you see the oral cavity in cross-section: palate, tongue, jaw and the mouthpiece at the front.'],
      [11, 18, 'Die Luft kommt aus dem hinteren Mundraum und strömt nach vorne zu den Lippen.', 'The air comes from the back of the mouth and flows forward to the lips.'],
      [18, 25, 'Dort bringt sie die Lippen zum Schwingen. Die Lippen arbeiten dabei als passive Membran.', 'There it makes the lips vibrate. The lips work as a passive membrane.'],
      [25, 32, 'Sie spannen sich nicht an, um den Ton zu machen. Sie lassen sich von der Luft bewegen.', 'They do not tense up to make the note. They let the air move them.'],
      [32, 39, 'Das Horn nimmt diese Schwingung auf, verstärkt sie und formt daraus den Ton.', 'The horn picks up this vibration, amplifies it and shapes it into a note.'],
      [39, 47, 'Wie hoch der Ton klingt, entscheidet die Luftgeschwindigkeit, nicht die Spannung der Lippen.', 'How high the note sounds depends on the air speed, not on the tension of the lips.'],
      [47, 54, 'Schnellere Luft, höherer Ton. Langsamere Luft, tieferer Ton.', 'Faster air, higher note. Slower air, lower note.'],
      [54, 61, 'Im nächsten Video erkundest du den Unterschied zwischen Luftmenge und Luftgeschwindigkeit.', 'In the next video you explore the difference between air volume and air speed.'],
    ],
    spuren: {
      zunge: 0.3,
      luft: [[11, 0], [16, 1]],
      fluss: [[11, 0], [13, 0.55], [39.5, 0.55], [44, 1], [50.5, 1], [51.5, 0.55]],
      lippen: [[17, 0], [19, 1]],
      ringe: [[32, 0], [33.5, 1], [56, 1], [58, 0]],
      klang: [[32, 0], [32.4, 1], [55.5, 1], [57, 0]],
      hz: [[0, 233], [39.5, 233], [44, 349], [50.5, 349], [51.5, 233]],
      anzeige: [[38.5, 0], [39.5, 1]],
    },
  },
  {
    datei: '00-2', nummer: '00.2', phase: 'explore', szene: 'kanaele', dauer: 62,
    text: [
      [0, 5, 'Video 00.2: Luftmenge und Luftgeschwindigkeit.', 'Video 00.2: Air volume and air speed.'],
      [5, 12, 'Luftmenge und Luftgeschwindigkeit klingen ähnlich, sind aber zwei verschiedene Dinge.', 'Air volume and air speed sound alike, but they are two different things.'],
      [12, 19, 'Oben strömt viel Luft durch einen weiten Kanal. Sie bewegt sich langsam.', 'At the top, a lot of air flows through a wide channel. It moves slowly.'],
      [19, 26, 'Unten strömt wenig Luft durch einen engen Kanal. Sie bewegt sich schnell.', 'At the bottom, a little air flows through a narrow channel. It moves fast.'],
      [26, 33, 'Probier es aus: Blas über deine Handfläche, erst mit weitem Mund, dann durch einen schmalen Spalt.', 'Try it: blow across your palm, first with your mouth wide open, then through a narrow gap.'],
      [33, 40, 'Du nimmst nicht mehr Luft, und trotzdem spürst du den Luftstrom beim schmalen Spalt deutlicher.', 'You do not take more air, and still you feel the airflow more clearly through the narrow gap.'],
      [40, 48, 'Für die Tonhöhe zählt die Geschwindigkeit. Der schnelle Luftstrom ergibt den höheren Ton.', 'For pitch, speed is what counts. The fast airflow gives the higher note.'],
      [48, 55, 'Die Luftmenge entscheidet eher darüber, wie lange du einen Ton halten kannst.', 'Air volume decides more about how long you can hold a note.'],
      [55, 61, 'Im nächsten Video übst du, gleichmäßig gegen einen Widerstand auszuatmen.', 'In the next video you practise breathing out evenly against resistance.'],
    ],
    spuren: {
      oben: [[12, 0], [13.5, 1]],
      unten: [[19, 0], [20.5, 1]],
      markOben: [[26.5, 0], [27, 1], [30, 1], [30.4, 0], [40.8, 0], [41.2, 1], [43.8, 1], [44.2, 0], [48.5, 0], [49, 1], [54.5, 1], [55, 0]],
      markUnten: [[30.3, 0], [30.7, 1], [33.6, 1], [34, 0], [44.3, 0], [44.7, 1], [47.4, 1], [47.8, 0]],
      anzeige: [[40, 0], [41, 1]],
      klang: [[41, 0], [41.3, 1], [43.6, 1], [44, 0], [44.5, 0], [44.8, 1], [47.2, 1], [47.6, 0]],
      hz: [[0, 175], [44.2, 175], [44.2, 349]],
      rauschen: [[12, 0], [12.6, 0.2], [18.5, 0.2], [19.5, 0.3], [25.5, 0.3], [26, 0], [27, 0], [27.4, 0.22], [30, 0.22], [30.4, 0], [30.7, 0.32], [33.6, 0.32], [34, 0]],
      hell: [[12, 0.15], [19, 0.15], [19.5, 0.85], [26.5, 0.15], [30.4, 0.15], [30.6, 0.85]],
    },
  },
  {
    datei: '00-3', nummer: '00.3', phase: 'train', szene: 'atem', dauer: 60,
    text: [
      [0, 6, 'Video 00.3: Ausatmen mit Widerstand. Setz oder stell dich bequem hin.', 'Video 00.3: Breathing out against resistance. Sit or stand comfortably.'],
      [6, 12, 'Lass zwischen den Lippen einen engen Spalt. Dort soll die Luft einen leichten Widerstand spüren.', 'Leave a narrow gap between your lips. That is where the air should meet slight resistance.'],
      [12, 16, 'Runde 1. Atme ruhig ein.', 'Round 1. Breathe in calmly.'],
      [16, 21, 'Und jetzt gleichmäßig aus, durch den Spalt.', 'And now breathe out evenly, through the gap.'],
      [21, 26, 'Der Hals bleibt weit, ohne Druck.', 'Your throat stays open, without pressure.'],
      [26, 30, 'Runde 2. Einatmen.', 'Round 2. Breathe in.'],
      [30, 35, 'Ausatmen. Achte darauf, dass der Luftstrom gleich schnell bleibt.', 'Breathe out. Make sure the airflow keeps the same speed.'],
      [35, 40, 'Wird es unruhig, hör auf. So lange, wie es ruhig geht, reicht.', 'If it gets unsteady, stop. As long as it stays calm is enough.'],
      [40, 44, 'Runde 3. Einatmen.', 'Round 3. Breathe in.'],
      [44, 49, 'Ausatmen, gleichmäßig und leise.', 'Breathe out, evenly and quietly.'],
      [49, 54, 'Spür nach, wo du den Widerstand bemerkst: an den Lippen, nicht im Hals.', 'Notice where you feel the resistance: at the lips, not in your throat.'],
      [54, 59, 'Das war die Übung. Drei Runden reichen, gern mehrmals am Tag.', 'That was the exercise. Three rounds are enough, several times a day if you like.'],
    ],
    atem: atem00,
    spuren: { ...atemTon(atem00), spalt: [[6, 0], [8, 1]] },
  },
  {
    datei: '00-4', nummer: '00.4', phase: 'apply', szene: 'ton', dauer: 63,
    text: [
      [0, 6, 'Video 00.4: Ein Ton, lang gehalten. Nimm dein Horn.', 'Video 00.4: One note, held long. Pick up your horn.'],
      [6, 13, 'Spiel einen bequemen Ton in der Mittellage. Welcher genau, ist nicht wichtig.', 'Play a comfortable note in the middle register. Which one exactly does not matter.'],
      [13, 20, 'Halt den Ton, so lange es ruhig geht. Hör nicht auf den Klang, spür die Luft.', 'Hold the note as long as it stays calm. Do not listen to the sound, feel the air.'],
      [20, 27, 'Bleibt die Luft gleich schnell, bleibt auch der Ton ruhig, wie die Linie hier.', 'If the air keeps the same speed, the note stays steady too, like the line here.'],
      [27, 34, 'Es darf anfangs blöd klingen. Klang ist in dieser Lektion kein Maßstab.', 'It is allowed to sound silly at first. Sound is not the measure in this lesson.'],
      [34, 41, 'Wird die Luft langsamer, sinkt der Ton oder bricht ab.', 'If the air slows down, the note drops or breaks off.'],
      [41, 48, 'Dann setz neu an, mit derselben Geschwindigkeit wie am Anfang.', 'Then start again, with the same speed as at the beginning.'],
      [48, 55, 'Noch einmal: einatmen, ansetzen, Ton halten.', 'Once more: breathe in, set the mouthpiece, hold the note.'],
      [55, 62, 'Damit ist Lektion 00 abgeschlossen. Weiter geht es mit der Zungendichtung.', 'That completes lesson 00. Next comes the tongue seal.'],
    ],
    spuren: {
      klang: [[14, 0], [14.4, 1], [29.5, 1], [30.2, 0], [34, 0], [34.4, 1], [38.5, 1], [40.5, 0.6], [41, 0], [48, 0], [48.4, 1], [59.5, 1], [60.2, 0]],
      hz: [[0, 349], [38.5, 349], [40.8, 318], [42, 349]],
      fluss: [[14, 0], [14.4, 0.8], [29.5, 0.8], [30.2, 0], [34, 0], [34.4, 0.8], [38.5, 0.8], [40.8, 0.35], [41, 0], [48, 0], [48.4, 0.8], [59.5, 0.8], [60.2, 0]],
    },
  },
  {
    datei: '01-1', nummer: '01.1', phase: 'understand', szene: 'mundraum', dauer: 62,
    text: [
      [0, 6, 'Video 01.1: Warum der Ton nicht von der Lippe kommt.', 'Video 01.1: Why the note does not come from the lips.'],
      [6, 13, 'Oft heißt es, der Ton entstehe durch fest angespannte Lippen. Das stimmt so nicht.', 'It is often said that the note comes from tightly tensed lips. That is not quite right.'],
      [13, 20, 'Die Lippen sind eine passive Membran. Sie schwingen, weil Luft mit Druck an ihnen vorbeiströmt.', 'The lips are a passive membrane. They vibrate because air flows past them under pressure.'],
      [20, 27, 'Damit dieser Druck gleichmäßig bleibt, braucht der Mundraum hinten eine Dichtung.', 'For this pressure to stay even, the oral cavity needs a seal at the back.'],
      [27, 35, 'Die Zunge hebt sich nach hinten oben, bis ihre Ränder an den oberen Backenzähnen anliegen.', 'The tongue rises back and up until its edges rest against the upper molars.'],
      [35, 42, 'So entsteht hinten ein geschlossener Raum, in dem sich Druck aufbauen kann.', 'This creates a closed space at the back in which pressure can build.'],
      [42, 49, 'Vorne bleibt ein schmaler Kanal. Durch ihn strömt die Luft schnell zu den Lippen.', 'At the front a narrow channel remains. Through it the air flows fast to the lips.'],
      [49, 56, 'Der Ton entsteht also aus Dichtung, Druck und Luftgeschwindigkeit, nicht aus Lippenspannung.', 'So the note comes from seal, pressure and air speed, not from lip tension.'],
      [56, 61, 'Im nächsten Video suchst du die Dichtung in deinem eigenen Mund.', 'In the next video you look for the seal in your own mouth.'],
    ],
    spuren: {
      zunge: [[0, 0.3], [27.5, 0.3], [33, 1]],
      dicht: [[31.5, 0], [33, 1]],
      druck: [[35, 0], [37, 1]],
      luft: [[13, 0], [17, 1]],
      fluss: [[13, 0.5], [42, 0.5], [44, 1.1]],
      lippen: [[15, 0], [17, 1]],
      ringe: [[49, 0], [50.5, 1], [57, 1], [59, 0]],
      klang: [[49, 0], [49.4, 1], [56.5, 1], [58, 0]],
      hz: 262,
      anzeige: [[42, 0], [43, 1]],
    },
  },
  {
    datei: '01-2', nummer: '01.2', phase: 'explore', szene: 'mundraum', dauer: 62,
    text: [
      [0, 6, 'Video 01.2: Die Dichtung finden.', 'Video 01.2: Finding the seal.'],
      [6, 13, 'Sag lautlos „i“ und halte die Zunge in dieser Lage.', 'Silently say “ee” and keep your tongue in that position.'],
      [13, 20, 'Die Zunge liegt jetzt hoch. Ihre Ränder sind nah an den oberen Backenzähnen.', 'Your tongue is now high. Its edges are close to your upper molars.'],
      [20, 28, 'Taste mit den Zungenrändern nach den Backenzähnen, langsam und ohne zu drücken.', 'Feel for your molars with the edges of your tongue, slowly and without pressing.'],
      [28, 35, 'Atme dabei leise aus. Wo die Luft seitlich entweicht, ist es noch nicht dicht.', 'Breathe out quietly as you do this. Where air escapes at the sides, it does not seal yet.'],
      [35, 42, 'Verändere die Lage ein wenig, bis die Luft nur noch vorne durch den Kanal geht.', 'Change the position a little until the air only goes through the channel at the front.'],
      [42, 49, 'Jede Mundhöhle ist anders. Deine Stelle kann etwas weiter vorne oder hinten liegen.', 'Every mouth is different. Your point may be a little further forward or back.'],
      [49, 56, 'Du musst nicht fest drücken. Dicht heißt nicht angespannt.', 'You do not have to press hard. Sealed does not mean tense.'],
      [56, 61, 'Im nächsten Video hältst du die Dichtung und bewegst dabei die Luft.', 'In the next video you hold the seal and move the air at the same time.'],
    ],
    spuren: {
      zunge: [[6, 0.3], [10, 0.82], [20, 0.82], [22, 0.74], [24, 0.88], [26, 0.78], [28, 0.84], [35, 0.84], [37.5, 0.94], [39, 1]],
      dicht: [[38, 0], [39.5, 1]],
      luft: [[28, 0], [31, 1]],
      fluss: 0.45,
      leck: [[28.5, 0], [30, 1], [36, 1], [38.5, 0]],
      lippen: [[29, 0], [31, 0.4]],
      variante: [[42, 0], [43, 1], [48, 1], [49, 0]],
      rauschen: [[28, 0], [28.8, 0.2], [55, 0.2], [56, 0]],
      hell: [[28, 0.55], [36, 0.55], [38.5, 0.35]],
    },
  },
  {
    datei: '01-3', nummer: '01.3', phase: 'train', szene: 'atem', dauer: 60,
    text: [
      [0, 6, 'Video 01.3: Dichtung halten, Luft bewegen.', 'Video 01.3: Hold the seal, move the air.'],
      [6, 12, 'Leg die Zungenränder an die oberen Backenzähne, so wie im letzten Video.', 'Place the edges of your tongue against your upper molars, as in the last video.'],
      [12, 16, 'Runde 1. Atme ruhig ein.', 'Round 1. Breathe in calmly.'],
      [16, 22, 'Und aus, durch den vorderen Kanal. Erst langsam.', 'And out, through the front channel. Slowly at first.'],
      [22, 28, 'Jetzt schneller, ohne mehr Luft zu nehmen. Die Zungenränder bleiben liegen.', 'Now faster, without taking more air. The edges of your tongue stay in place.'],
      [28, 32, 'Runde 2. Einatmen.', 'Round 2. Breathe in.'],
      [32, 38, 'Langsam ausatmen.', 'Breathe out slowly.'],
      [38, 44, 'Und schnell. Es ändert sich nur die Geschwindigkeit, nicht die Dichtung.', 'And fast. Only the speed changes, not the seal.'],
      [44, 48, 'Runde 3. Einatmen.', 'Round 3. Breathe in.'],
      [48, 54, 'Langsam, dann schnell. Wechsle in deinem eigenen Tempo.', 'Slow, then fast. Switch at your own pace.'],
      [54, 59, 'Löst sich die Dichtung, beginn die Runde neu. Es geht um Ruhe, nicht um Kraft.', 'If the seal comes loose, start the round again. This is about calm, not strength.'],
    ],
    atem: atem01,
    spuren: { ...atemTon(atem01), dicht: [[7, 0], [9, 1]], spalt: 1, tempoAnzeige: 1 },
  },
  {
    datei: '01-4', nummer: '01.4', phase: 'apply', szene: 'ton', dauer: 62,
    text: [
      [0, 6, 'Video 01.4: Mit Dichtung am Horn.', 'Video 01.4: With the seal on the horn.'],
      [6, 13, 'Spiel den Ton aus Lektion 00 noch einmal, diesmal mit Zungendichtung.', 'Play the note from lesson 00 again, this time with the tongue seal.'],
      [13, 20, 'Leg zuerst die Zungenränder an, dann atme ein und setz an.', 'First place the edges of your tongue, then breathe in and set the mouthpiece.'],
      [20, 28, 'Halte den Ton. Achte darauf, was sich im Mundraum anders anfühlt.', 'Hold the note. Notice what feels different in your mouth.'],
      [28, 35, 'Nicht darauf, wie es klingt. Der Klang darf sich ändern, auch zum Schlechteren.', 'Not how it sounds. The sound may change, even for the worse.'],
      [35, 42, 'Bleibt die Luft vorne schnell und gleichmäßig? Die Linie zeigt es dir.', 'Does the air at the front stay fast and even? The line shows you.'],
      [42, 49, 'Zum Vergleich: Spiel denselben Ton einmal ohne Dichtung.', 'For comparison: play the same note once without the seal.'],
      [49, 56, 'Und wieder mit Dichtung. Spürst du den Unterschied im Druck?', 'And again with the seal. Do you feel the difference in pressure?'],
      [56, 61, 'Damit kennst du die Zungendichtung. Danach wird Lektion 02 freigeschaltet.', 'Now you know the tongue seal. After this, lesson 02 is unlocked.'],
    ],
    spuren: {
      dicht: [[13, 0], [15, 1], [42, 1], [42.5, 0], [49.5, 0], [50, 1]],
      klang: [[21, 0], [21.4, 1], [41, 1], [41.6, 0], [42.6, 0], [43, 1], [49.2, 1], [49.6, 0], [50.4, 0], [50.8, 1], [58, 1], [58.6, 0]],
      hz: 349,
      wackeln: [[42.5, 0], [43.2, 1], [49.2, 1], [49.6, 0]],
      fluss: [[21, 0], [21.4, 0.85], [41, 0.85], [41.6, 0], [42.6, 0], [43, 0.6], [49.2, 0.6], [49.6, 0], [50.4, 0], [50.8, 0.85], [58, 0.85], [58.6, 0]],
    },
  },
];

/** Tonhöhe mit Wackeln (ohne Dichtung): gemeinsam für Bild und Ton. */
export function tonhoehe(spuren, t) {
  const w = spur(spuren.wackeln, t);
  return spur(spuren.hz, t, 349) + w * (7 * Math.sin(2 * Math.PI * 1.3 * t) + 4 * Math.sin(2 * Math.PI * 2.9 * t + 1));
}
