// How large the mp4 gets when everything moves, which is the worst that an encoder can be given.
import { statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { onword } from '../support/command.js';
import { withTempFolder } from '../support/temp-folder.js';

/** It has 2.7 now, and 6.1 with the preset superfast. */
const MOST_MB = 4;

/** A crowd of dots in which none stands still. */
const CROWD = `import { custom, film, say, show, value } from 'onword';
export default film('A crowd', () => {
  const go = value(0);
  show(custom({ w: 1920, h: 1080, name: 'the crowd', state: { go }, draw(pen, s) {
    for (let i = 0; i < 160; i++) {
      const x = ((i * 397) % 1920) + s.go * (60 + (i % 7) * 25);
      pen.circle(x % 1920, 90 + ((i * 211) % 900), 14 + (i % 5) * 4, { fill: ['blue', 'green', 'red'][i % 3] });
    }
  } }));
  go.flow(1, { d: 0 });
  say\`They all go on.\`;
});
`;

test('make: a film in which everything moves stays small', () =>
  withTempFolder(async (folder) => {
    const [file, mp4] = [path.join(folder, 'crowd.js'), path.join(folder, 'crowd.mp4')];
    writeFileSync(file, CROWD);
    const { code, out } = await onword(['make', file, '--out', mp4], { cache: folder });
    same(code, 0, out);
    const megabytes = statSync(mp4).size / 1e6;
    ok(megabytes < MOST_MB, `it has ${megabytes.toFixed(1)} MB`);
  }));
