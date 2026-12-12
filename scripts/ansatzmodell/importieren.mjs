/**
 * Übernimmt das Ansatzmodell nach Kettschau aus der HTML-Datei des Modells (eine Datei mit allen Bildern eingebettet,
 * z. B. „Ansatzmodell_nach_Kettschau_Alpha_01.html“) in die Website:
 *
 *   npm run modell:ansatz -- <pfad/zur/datei.html>
 *
 * - Bilder → public/modelle/ansatzmodell/ (Tonhöhe 300 Bilder, Übergang 31 Bilder, Ebenen Zähne und Lippen)
 * - Messwerte (Luftstrom-Pfade, Pfeile, Kiefer, Tonumfang) → src/lib/ansatzmodell-daten.json
 *
 * Darstellung und Verhalten auf der Website: src/components/sections/Ansatzmodell.astro und
 * src/scripts/ansatzmodell.ts (docs/entwicklung.md#ansatzmodell). Die Datei selbst wird nicht ins Repo gelegt.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const quelle = process.argv[2];
if (!quelle) {
  console.error('Aufruf: npm run modell:ansatz -- <pfad/zur/datei.html>');
  process.exit(1);
}
const wurzel = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const ziel = path.join(wurzel, 'public/modelle/ansatzmodell');
fs.mkdirSync(ziel, { recursive: true });

const html = fs.readFileSync(quelle, 'utf8');
const zeilen = html.split('\n');

const schreiben = (name, dataUrl) => {
  const m = dataUrl.match(/^data:image\/(\w+);base64,(.+)$/s);
  if (!m) throw new Error(`Kein eingebettetes Bild für ${name}`);
  const datei = `${name}.${m[1]}`;
  fs.writeFileSync(path.join(ziel, datei), Buffer.from(m[2], 'base64'));
  return datei;
};

// Ebenen über dem Bild (alle 1920 × 1080, durchsichtig)
const ebenen = { upFill: 'zaehne-oben-fuellung', upStroke: 'zaehne-oben-kontur', loFill: 'zaehne-unten-fuellung', loStroke: 'zaehne-unten-kontur', lips: 'lippen' };
const ebenenDateien = {};
for (const [id, name] of Object.entries(ebenen)) {
  const m = html.match(new RegExp(`id="${id}" src="(data:image/[^"]+)"`));
  if (!m) throw new Error(`Ebene ${id} fehlt in der Datei`);
  ebenenDateien[name] = schreiben(name, m[1]);
}

// Bildfolgen: const EMBED={main:[…],tr:[…]};
const embedZeile = zeilen.find((z) => z.startsWith('const EMBED='));
if (!embedZeile) throw new Error('const EMBED fehlt in der Datei');
const embed = vm.runInNewContext(`(${embedZeile.slice('const EMBED='.length).replace(/;\s*$/, '')})`);
const folge = (liste, name) => liste.map((url, i) => schreiben(`${name}-${String(i).padStart(3, '0')}`, url));
const tonhoehe = folge(embed.main, 'tonhoehe');
const uebergang = folge(embed.tr, 'uebergang');

// Messwerte: die Konstanten im Skript der Datei, ohne es auszuführen (nur die Zeilen mit const … = Wert)
const konstanten = {};
for (const z of zeilen) {
  const m = z.match(/^const\s+(.+?);\s*(\/\/.*)?$/);
  if (!m || z.startsWith('const EMBED=') || /=>|getElementById|document|\$\(/.test(z)) continue;
  for (const teil of m[1].split(/,\s*(?=[A-Z_]+\s*=)/)) {
    const [name, ...wert] = teil.split('=');
    try {
      konstanten[name.trim()] = vm.runInNewContext(`(${wert.join('=').trim()})`);
    } catch {
      /* keine Messwerte */
    }
  }
}
const pflicht = ['AIR', 'ARROW_TOP', 'ARROW_BOTTOM', 'MAIN_FRAMES', 'NP_FRAME', 'TR_FRAMES', 'JAW_MAIN_PX', 'JAW_TR_PX', 'P_MAX', 'P_NP', 'AIR_SPEED_LOW', 'AIR_SPEED_HIGH', 'FPS_TR'];
for (const p of pflicht) if (!(p in konstanten)) throw new Error(`Messwert ${p} fehlt in der Datei`);
const k = konstanten;
if (k.MAIN_FRAMES !== tonhoehe.length || k.TR_FRAMES !== uebergang.length) throw new Error('Anzahl der Bilder passt nicht zu MAIN_FRAMES / TR_FRAMES');

const daten = {
  _quelle: path.basename(quelle).replace(/^[0-9a-f]{8}-/, ''),
  _hinweis: 'Erzeugt von scripts/ansatzmodell/importieren.mjs – nicht von Hand ändern. Koordinaten im Raum 1920 × 1080.',
  bilder: {
    tonhoehe: tonhoehe.length,
    uebergang: uebergang.length,
    endung: path.extname(tonhoehe[0]).slice(1),
    ebenen: ebenenDateien,
  },
  nullpunktBild: k.NP_FRAME,
  tonumfang: k.P_MAX, // Halbtöne über dem tiefsten Ton (notiert F2 = MIDI 41)
  nullpunkt: k.P_NP,
  kieferTonhoehe: k.JAW_MAIN_PX, // Unterkiefer im ersten Bild, gemessen vom Nullpunkt (px)
  kieferUebergang: k.JAW_TR_PX,
  luftTempo: [k.AIR_SPEED_LOW, k.AIR_SPEED_HIGH], // px/s beim tiefsten / höchsten Ton
  uebergangBildrate: k.FPS_TR,
  luft: { tief: k.AIR.Low.pts, nullpunkt: k.AIR.Nullpunkt.pts, hoch: k.AIR.High.pts },
  pfeilOben: { tief: k.ARROW_TOP.low, nullpunkt: k.ARROW_TOP.npp, hoch: k.ARROW_TOP.high },
  pfeilUnten: k.ARROW_BOTTOM,
};
fs.writeFileSync(path.join(wurzel, 'src/lib/ansatzmodell-daten.json'), JSON.stringify(daten) + '\n');

const groesse = fs.readdirSync(ziel).reduce((s, f) => s + fs.statSync(path.join(ziel, f)).size, 0);
console.log(`Ansatzmodell übernommen: ${tonhoehe.length} + ${uebergang.length} Bilder, ${Object.keys(ebenenDateien).length} Ebenen, ${(groesse / 1e6).toFixed(1)} MB in public/modelle/ansatzmodell/`);
