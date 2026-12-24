// A cache of its own for the program while it runs in this process. Loaded before anything of the program.
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { settingsFor } from './settings.js';

/** Everything the program keeps lies here while a test file runs. */
export const cache = mkdtempSync(path.join(os.tmpdir(), 'onword cache '));
process.on('exit', () => rmSync(cache, { recursive: true, force: true }));

// The program reads its settings once, as it is loaded. A test that loaded it before this module would work in the
// cache of whoever runs the tests, and `clean` would clean that one.
Object.assign(process.env, settingsFor(cache));
const { CACHE } = await import('../../src/system/folders.js');
if (CACHE !== cache) throw new Error(`the program was loaded before its cache was set: ${CACHE}`);
