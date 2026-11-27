// Turkey Trot: Great Escape — the hand-in program for turkey-run-game-01.
// Node 22, standard library only. It takes this repository's game/ (plain static
// files a desktop browser loads offline) and screenshots/ (real renders of the
// game, the first by name the cover), copies both into the output directory and
// writes the dossier.json the judge reads, built by the vendored make.fun
// library under vendor/ (kept exactly as the kit shipped it).
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game itself locally with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

function countFiles(dir) {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return total;
}

function totalBytes(dir) {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    total += entry.isDirectory() ? totalBytes(path) : statSync(path).size;
  }
  return total;
}

// Refuse early, with a readable error, when the entry would break the caps the
// scorer enforces (reference/gate.json): at most 4 screenshots, each at most
// 256 KiB; game/ at most 993 files and 48 MiB in all. The dossier's own text is
// capped at 160 KiB inside buildDossier.
const shotNames = existsSync(shotsDir) ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')) : [];
if (shotNames.length < 3 || shotNames.length > 4) {
  throw new Error(`screenshots/: need 3 or 4 shots, found ${shotNames.length}`);
}
for (const name of shotNames) {
  const size = statSync(join(shotsDir, name)).size;
  if (size > 262144) throw new Error(`screenshots/${name} is ${size} bytes, over the 256 KiB cap`);
}
if (countFiles(gameDir) > 993) throw new Error('game/: more than 993 files');
if (totalBytes(gameDir) > 50331648) throw new Error('game/: more than 48 MiB');

mkdirSync(out, { recursive: true });
cpSync(gameDir, join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(shotsDir)) cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log(`hand-in written to ${out}: game/ (${countFiles(gameDir)} files), ${shotNames.length} screenshots, dossier.json`);
