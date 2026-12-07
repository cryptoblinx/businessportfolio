// Copies the four games into public/games/<id>/ so the portfolio can serve them as static demos.
// Never writes inside the game repos except Wizard Cat Cafe's own build output (its var/dist).
// Usage: node bin/sync-games.mjs
import { cp, mkdir, readFile, rm, writeFile, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rewriteImportMap } from '../lib/import-map.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
// The game repos sit next to this one; override with GAMES_HOME.
const HOME = process.env.GAMES_HOME ?? path.dirname(ROOT);
const OUT = path.join(ROOT, 'public', 'games');

const CARD_GAMES = [
  // The domino repo may sit on an experiment branch; the portfolio always ships master.
  { id: 'domino', repo: `${HOME}/domino-game`, ref: 'master' },
  { id: 'truco', repo: `${HOME}/truco-game` },
  { id: 'caida', repo: `${HOME}/caida-game` },
];

/** The game's src/ folder: the working tree, or a read-only export of a git ref. */
async function sourceDir(repo, ref, id) {
  if (!ref) return path.join(repo, 'src');
  const dir = path.join(tmpdir(), `portfolio-sync-${id}`);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const tarFile = path.join(dir, 'src.tar');
  execFileSync('git', ['-C', repo, 'archive', '--format=tar', '-o', tarFile, ref, 'src']);
  execFileSync('tar', ['-xf', 'src.tar'], { cwd: dir }); // relative path: GNU tar reads 'C:' as a remote host
  return path.join(dir, 'src');
}

async function copyCardGame({ id, repo, ref }) {
  const dest = path.join(OUT, id);
  const base = `/games/${id}/`;
  await rm(dest, { recursive: true, force: true });
  await cp(await sourceDir(repo, ref, id), dest, { recursive: true });
  await mkdir(path.join(dest, 'vendor', 'three'), { recursive: true });
  await cp(path.join(repo, 'node_modules', 'three', 'build', 'three.module.min.js'), path.join(dest, 'vendor', 'three', 'three.module.min.js'));
  await cp(path.join(repo, 'node_modules', 'three', 'LICENSE'), path.join(dest, 'vendor', 'three', 'LICENSE'));
  for (const name of await readdir(dest)) {
    if (!name.endsWith('.html')) continue;
    const file = path.join(dest, name);
    await writeFile(file, rewriteImportMap(await readFile(file, 'utf8'), base));
  }
  console.log(`synced ${id}`);
}

async function buildCatGame() {
  const repo = `${HOME}/cat-wizard-office`;
  const base = '/games/wizard-cat-cafe/';
  execFileSync(process.execPath, ['bin/build.mjs', base], { cwd: repo, stdio: 'inherit' });
  const dest = path.join(OUT, 'wizard-cat-cafe');
  await rm(dest, { recursive: true, force: true });
  await cp(path.join(repo, 'var', 'dist', base.replaceAll('/', '')), dest, { recursive: true });
  console.log('synced wizard-cat-cafe');
}

await mkdir(OUT, { recursive: true });
await buildCatGame();
for (const g of CARD_GAMES) await copyCardGame(g);
