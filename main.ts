// LOWTIDE — The Bell Route: hand-in program.
// Copies the playable game and its screenshots to the output directory and
// writes dossier.json there, built by the kit library from this repository.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const dossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1_000,
};

const handedInTrees = ['game', 'screenshots'] as const;

function handIn(): number {
  mkdirSync(outputDir, { recursive: true });
  for (const tree of handedInTrees) {
    cpSync(join(repoRoot, tree), join(outputDir, tree), { recursive: true });
  }
  const dossier = buildDossier(repoRoot, dossierCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  return dossier.length;
}

const dossierBytes = handIn();
console.log(`lowtide: game, screenshots and dossier.json (${dossierBytes} bytes) written to ${outputDir}`);
