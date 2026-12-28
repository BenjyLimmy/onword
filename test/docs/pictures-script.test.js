// scripts/pictures.js: which pictures a run draws and marks as current, and where it finds the formatter.
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { choose } from '../../scripts/pictures/choose.js';
import { stampsOf } from '../../scripts/pictures/digest.js';
import { formatted } from '../../scripts/pictures/documents.js';
import { shots } from '../../scripts/pictures/sources.js';
import { Pen } from '../../src/draw/pen.js';
import { ok, same } from '../support/assert.js';
import { withTempFolder } from '../support/temp-folder.js';

const SHOTS = ['parts/box', 'parts/link', 'previews/pod'].map((name) => ({ name }));
const namesOf = (shots) => shots.map(({ name }) => name);
/** box is current, link has changed, pod was never drawn. */
const run = (args) =>
  choose(args, SHOTS, {
    known: { 'parts/box': 'b', 'parts/link': 'old', gone: 'g' },
    stamp: ({ name }) => (name === 'parts/box' ? 'b' : `new of ${name}`),
    isThere: ({ name }) => name !== 'previews/pod',
  });

test('pictures script: without names it draws and marks what is new or has changed', () => {
  const { drawn, stamps, left } = run([]);
  same(namesOf(drawn), ['parts/link', 'previews/pod']);
  same(stamps, {
    'parts/box': 'b',
    'parts/link': 'new of parts/link',
    'previews/pod': 'new of previews/pod',
  });
  same(left, []);
  same(namesOf(run(['--all']).drawn), namesOf(SHOTS));
});

test('pictures script: with names it draws and marks those only, and says which stay old', () => {
  for (const name of ['link', 'parts/link']) {
    const { drawn, stamps, left } = run([name]);
    same(namesOf(drawn), ['parts/link'], name);
    same(stamps, { 'parts/box': 'b', 'parts/link': 'new of parts/link' }, name);
    same(left, ['previews/pod'], name);
  }
});

test('pictures script: a name that no picture has, and an option that there is not, are refused', () => {
  for (const [args, told] of [
    [['lnik'], /there is no picture "lnik"; the nearest are .*parts\/link/],
    [['--every'], /node scripts\/pictures\.js \[--all \| name \.\.\.\]/],
    [['--all', 'link'], /--all \| name/],
  ]) {
    let said = '';
    try {
      run(args);
    } catch (error) {
      said = error.message;
    }
    ok(told.test(said), `${args}: ${said}`);
  }
});

test('pictures script: the formatter is found in a folder above, as in a clone without its own', () =>
  withTempFolder((folder) => {
    const bin = path.join(folder, 'node_modules', '.bin');
    const clone = path.join(folder, 'clone');
    mkdirSync(bin, { recursive: true });
    mkdirSync(clone);
    writeFileSync(path.join(bin, 'biome'), '#!/bin/sh\ncat\necho "// formatted above"\n');
    chmodSync(path.join(bin, 'biome'), 0o755);
    same(formatted('1;\n', clone), '1;\n// formatted above\n');
  }));

test('pictures script: the stamp of a picture changes when the code that draws it does', async () => {
  const box = shots.filter(({ name }) => name === 'parts/box');
  const stamp = async () => (await stampsOf(box)).get('parts/box');
  const before = await stamp();
  same(await stamp(), before, 'the same code gives the same stamp:');
  const { rect } = Pen.prototype;
  Pen.prototype.rect = function (x, y, w, h, style) {
    return rect.call(this, x + 1, y, w, h, style);
  };
  try {
    ok((await stamp()) !== before, 'a box that is drawn elsewhere has the old stamp');
  } finally {
    Pen.prototype.rect = rect;
  }
});
