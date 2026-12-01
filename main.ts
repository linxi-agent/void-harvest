// VOID HARVEST hand-in program (Node 22, standard library only).
//
// The playable game lives in game/ as plain static files a desktop browser
// loads offline. This program copies game/ and screenshots/ beside it into
// the output directory and asks the vendored make.fun library to build
// dossier.json, the summary the judge reads. Run locally with
// MAKEFUN_OUTPUT_DIR set to a scratch folder to preview the hand-in.

import { cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, closeSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyInto(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

copyInto(join(root, 'game'), join(outDir, 'game'));
if (existsSync(join(root, 'screenshots'))) copyInto(join(root, 'screenshots'), join(outDir, 'screenshots'));
else mkdirSync(join(outDir, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log('VOID HARVEST: dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(describeRefusal(outDir, caps, err));
  process.exitCode = 1;
}

// When the library refuses, walk the output once and list every problem in
// plain words, so a local run shows all fixes at once instead of one by one.
function describeRefusal(dir: string, c: DossierCaps, first: Error): string {
  const problems: string[] = [];
  const num = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  const maxPath = c.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  const maxShots = Math.min(c.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(c.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  let gameEntries = 0;
  let gameBytes = 0;
  let sawIndex = false;
  const walk = (rel: string): void => {
    let entries;
    try { entries = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true }); }
    catch { problems.push(`game/${rel} cannot be read`); return; }
    for (const e of entries) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      gameEntries++;
      if (Buffer.byteLength(path) > maxPath) problems.push(`game/${path} path is over ${num(maxPath)} bytes`);
      const st = lstatSync(join(gameDir, path));
      if (st.isDirectory()) walk(path);
      else if (st.isFile()) { gameBytes += st.size; if (path === 'index.html') { sawIndex = true; if (st.size > INDEX_HTML_MAX_BYTES) problems.push(`game/index.html is ${num(st.size)} bytes (max ${num(INDEX_HTML_MAX_BYTES)})`); } }
      else problems.push(`game/${path} is a link or special file; only plain files belong in game/`);
    }
  };
  if (!existsSync(gameDir)) problems.push('game/ is missing');
  else {
    walk('');
    if (!sawIndex) problems.push('game/index.html is missing');
    if (gameEntries > (c.game_max_files ?? Infinity)) problems.push(`game/ holds ${num(gameEntries)} entries (max ${num(c.game_max_files ?? 0)})`);
    if (gameBytes > (c.game_max_bytes ?? Infinity)) problems.push(`game/ files total ${num(gameBytes)} bytes (max ${num(c.game_max_bytes ?? 0)})`);
  }

  if (!existsSync(shotsDir)) problems.push('screenshots/ is missing');
  else {
    const names = readdirSync(shotsDir, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => e.name).sort();
    if (names.length === 0) problems.push('screenshots/ holds no image');
    if (names.length > maxShots) problems.push(`screenshots/ holds ${names.length} files (max ${maxShots})`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name} has an invalid name`);
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > maxShotBytes) problems.push(`screenshots/${name} is ${num(size)} bytes (max ${num(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(join(shotsDir, name), 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither PNG nor JPEG`);
    }
  }

  if (problems.length === 0) return `VOID HARVEST: no dossier written: ${first.message}`;
  return ['VOID HARVEST: no dossier written; fix these first:', ...problems.map((p) => `  - ${p}`), `(library stopped at: ${first.message})`].join('\n');
}
