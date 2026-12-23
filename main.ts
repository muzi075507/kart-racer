// TURBO TINY GP — grader entrypoint, Node 22, standard library only.
//
// The race itself lives in game/ as a static site: open game/index.html in
// a desktop browser and it plays with no server and no network. Running
// this file stages game/ and screenshots/ into the output directory and
// produces dossier.json via the vendored make.fun helper, giving judges
// the source outline and the screenshot sheet in one artifact.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

interface TreeTotals {
  files: number;
  bytes: number;
}

function walkTree(dir: string): TreeTotals {
  const totals: TreeTotals = { files: 0, bytes: 0 };
  for (const child of readdirSync(dir, { withFileTypes: true })) {
    const childPath = join(dir, child.name);
    if (child.isDirectory()) {
      const subTotals = walkTree(childPath);
      totals.files += subTotals.files;
      totals.bytes += subTotals.bytes;
    } else {
      totals.files += 1;
      totals.bytes += statSync(childPath).size;
    }
  }
  return totals;
}

function stageTree(name: string): void {
  const source = join(entryDir, name);
  const target = join(outputDir, name);
  mkdirSync(target, { recursive: true });
  if (existsSync(source)) {
    cpSync(source, target, { recursive: true });
  }
}

mkdirSync(outputDir, { recursive: true });
stageTree('game');
stageTree('screenshots');

const gameTotals = walkTree(join(outputDir, 'game'));
const screenshotTotal = readdirSync(join(outputDir, 'screenshots')).length;
console.error(
  `TURBO TINY GP staged ${gameTotals.files} game files ` +
    `(${gameTotals.bytes} bytes) plus ${screenshotTotal} screenshots at ${outputDir}`,
);

// Caps from the kit: four screenshots max at 256 KiB each, game/ at most
// 993 entries and 48 MiB, paths no longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.error(`TURBO TINY GP dossier.json complete (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`TURBO TINY GP dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
