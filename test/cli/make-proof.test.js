// make compares pictures of the mp4 with the film: one that is late is told with what moves there, and a slow fade is no fault.
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { onword } from '../support/command.js';
import { withTempFolder } from '../support/temp-folder.js';

/** A large area that goes so much pale in this time, or whose dot goes across it. */
const filmOf = (state, seconds, much = 0.75) => `import { custom, film, say, show } from 'onword';
export default film('Area', {}, () => {
  const area = custom({ w: 1700, h: 900, name: 'the area', state: { pale: 0, far: 0 }, draw(pen, s) {
    pen.group({ alpha: 1 - ${much} * s.pale }, () => pen.rect(0, 0, 1700, 900, { fill: 'blue' }));
    pen.circle(250 + 1200 * s.far, 450, 200, { fill: 'red' });
  } });
  show(area);
  say\`Now \${() => area.to({ ${state}: 1 }, { d: ${seconds} })}it changes, and all of us can see it.\`;
});`;

const made = async (cache, text, more) => {
  const file = path.join(cache, 'area.js');
  writeFileSync(file, text);
  const told = await onword(['make', file, '--voice', 'none'], { cache, ...more });
  return { ...told, isKept: existsSync(path.join(cache, 'area.mp4')) };
};

test('make: a slow fade is made, though the encoder shows some of its pictures twice', () =>
  withTempFolder(async (cache) => {
    for (const [seconds, much] of [
      [2, 0.3],
      [4, 0.75],
      [6, 0.75],
    ]) {
      const { code, out, isKept } = await made(cache, filmOf('pale', seconds, much));
      same([code, isKept], [0, true], out);
    }
  }));

test('make: a film whose pictures come out one frame late is refused, with the line and what moves there', () =>
  withTempFolder(async (cache) => {
    const late = await made(cache, filmOf('far', 1.5), { breaking: 'late-pictures.js' });
    same([late.code, late.isKept], [2, false], late.out);
    const told =
      /its picture at \d\.\d\d s is (?:the one of a frame beside it|not the film's) \(.*?dB.*?\): line 8, .*the area/;
    ok(told.test(late.out), late.out);
  }));
