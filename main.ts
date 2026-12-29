// Hands KEEN in: copies the game and its screenshots to the output folder and writes the dossier
// the judge reads. Try it locally with: MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const repository = import.meta.dirname;
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The scorer's own limits, so a dossier that is written here is one it will accept. */
const limits: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function handIn(folder: string): void {
  const target = join(output, folder);
  rmSync(target, { recursive: true, force: true });
  cpSync(join(repository, folder), target, { recursive: true });
}

mkdirSync(output, { recursive: true });
handIn('game');
handIn('screenshots');
const dossier = join(output, 'dossier.json');
writeFileSync(dossier, buildDossier(output, limits));
console.log(`KEEN handed in: dossier.json, ${statSync(dossier).size} bytes`);
