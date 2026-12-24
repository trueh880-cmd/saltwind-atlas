// main.ts — hands The Saltwind Atlas in to the make.fun grader.
// Copies game/ and screenshots/ from this repository to the output
// directory (/output in the grader, $MAKEFUN_OUTPUT_DIR elsewhere) and
// writes dossier.json there with the kit's buildDossier, byte for byte
// deterministic across runs. Node 22, standard library only.

import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The bounty's caps: dossier text, screenshot count and size, game tree.
const DOSSIER_CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTreeIntoOutput(name: string): void {
  const source = join(repoRoot, name);
  const destination = join(outputDir, name);
  if (!existsSync(source)) {
    throw new Error(`entry is missing its ${name}/ directory`);
  }
  rmSync(destination, { recursive: true, force: true });
  cpSync(source, destination, { recursive: true, dereference: false });
}

function handInSaltwindAtlas(): void {
  mkdirSync(outputDir, { recursive: true });
  copyTreeIntoOutput('game');
  copyTreeIntoOutput('screenshots');
  const dossier = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

handInSaltwindAtlas();
