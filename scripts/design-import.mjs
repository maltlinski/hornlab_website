#!/usr/bin/env node
/**
 * Übernimmt das hornlab-Designsystem aus einem Export (Designsystem-Artifact in Claude, Ordner „project/“)
 * nach design/system/.
 *
 *   npm run design:import -- <pfad>
 *
 * <pfad> ist der Ordner, der tokens.css und README.md enthält (oder ein Ordner darüber).
 * Dateien werden überschrieben oder ergänzt, nichts wird gelöscht: Eine Datei, die das Designsystem nicht mehr hat,
 * bitte von Hand entfernen. Danach läuft automatisch `design:check`.
 */
import { cpSync, existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = resolve(import.meta.dirname, '..');
const TARGET = join(ROOT, 'design/system');

const src = process.argv[2];
if (!src) {
  console.error('Bitte den Pfad zum Export angeben:\n  npm run design:import -- ../hornlab-export/project');
  process.exit(1);
}

/** Designsystem-Ordner im Export finden (der erste Ordner mit tokens.css + README.md). */
function findSystem(dir, depth = 0) {
  if (existsSync(join(dir, 'tokens.css')) && readdirSync(dir).some((f) => /^readme\.md$/i.test(f))) return dir;
  if (depth > 4) return null;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === 'node_modules' || name.startsWith('.') || !statSync(p).isDirectory()) continue;
    const hit = findSystem(p, depth + 1);
    if (hit) return hit;
  }
  return null;
}

const system = findSystem(resolve(src));
if (!system) {
  console.error(`Kein Designsystem gefunden in ${src} (gesucht: Ordner mit tokens.css und README.md).`);
  process.exit(1);
}
console.log(`Designsystem gefunden: ${system}`);
cpSync(system, TARGET, { recursive: true, force: true, filter: (p) => !basename(p).startsWith('.') });
writeFileSync(
  join(TARGET, 'IMPORT.md'),
  `# Herkunft\n\nImportiert am ${new Date().toISOString().slice(0, 10)} aus \`${basename(resolve(src))}\`.\n` +
    'Nicht von Hand bearbeiten – Änderungen im Designsystem machen und neu importieren (siehe design/README.md).\n',
);
execFileSync('node', [join(ROOT, 'scripts/design-check.mjs')], { stdio: 'inherit' });
