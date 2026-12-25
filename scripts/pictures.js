#!/usr/bin/env node
// Draws the pictures of README.md, docs/reference.md and skills/onword/SKILL.md from the films they show, and writes the code beside them.
//   node scripts/pictures.js         what is new or has changed
//   node scripts/pictures.js --all   everything: after a change of how something looks
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Stop } from '../src/system/index.js';
import { writeDocuments } from './pictures/documents.js';
import { draw } from './pictures/draw.js';
import { filesOf, MEDIA, shots, stamp } from './pictures/sources.js';

const STAMPS = path.join(MEDIA, 'sources.json');

const isThere = (shot) => filesOf(shot).every((file) => existsSync(path.join(MEDIA, file)));

/** Pictures that nothing asks for any more. */
function removeOthers() {
  const wanted = new Set(['sources.json', ...shots.flatMap(filesOf)]);
  for (const entry of readdirSync(MEDIA, { recursive: true, withFileTypes: true })) {
    const file = path.join(entry.parentPath, entry.name);
    if (entry.isFile() && !wanted.has(path.relative(MEDIA, file))) rmSync(file);
  }
}

async function main([option]) {
  if (option && option !== '--all') throw new Stop('node scripts/pictures.js [--all]');
  const known = existsSync(STAMPS) ? JSON.parse(readFileSync(STAMPS, 'utf8')) : {};
  const old = shots.filter(
    (shot) => option === '--all' || known[shot.name] !== stamp(shot) || !isThere(shot),
  );
  if (old.length) await draw(old);
  removeOthers();
  const stamps = Object.fromEntries(shots.map((shot) => [shot.name, stamp(shot)]));
  writeFileSync(STAMPS, `${JSON.stringify(stamps, null, 2)}\n`);
  const written = writeDocuments();
  console.log(
    `${old.length} of ${shots.length} drawn; written: ${written.join(', ') || 'nothing'}`,
  );
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Stop ? error.message : error.stack);
  process.exitCode = 1;
}
