// The server hands out the files of a film: each as it is, or as it was when it was first asked for.
import { rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { changedOf } from '../../src/page/index.js';
import { serve } from '../../src/page/server.js';
import { same } from '../support/assert.js';
import { withTempFolder } from '../support/temp-folder.js';

/** What is handed out of a file before and after it was changed. */
const served = (files) =>
  withTempFolder(async (folder) => {
    const file = path.join(folder, 'kit.js');
    const { server, base } = await serve(files);
    const read = async () => (await fetch(`${base}/film${file}`)).text();
    try {
      writeFileSync(file, 'one');
      const first = await read();
      const before = files && (await changedOf(files));
      writeFileSync(file, 'two');
      const then = await read();
      const changed = files && (await changedOf(files));
      rmSync(file);
      const gone = files && (await changedOf(files));
      return { texts: [first, then], before, changed, gone, file };
    } finally {
      server.close();
    }
  });

test('server: each file is as it is on the disk, or for a film that is made as it was read first', async () => {
  same((await served()).texts, ['one', 'two']);
  same((await served(new Map())).texts, ['one', 'one']);
});

test('server: the files that were changed since are named with the time, and one that is gone without', async () => {
  const { before, changed, gone, file } = await served(new Map());
  same(before, []);
  same(
    changed.map((one) => [one.file, one.at instanceof Date]),
    [[file, true]],
  );
  same(gone, [{ file, at: undefined }]);
});
