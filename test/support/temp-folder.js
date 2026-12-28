import { mkdtemp, realpath, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

/** Runs a test with a folder of its own, which is gone afterwards. Its path has a space in it, on purpose. */
export async function withTempFolder(use) {
  const folder = await realpath(await mkdtemp(path.join(os.tmpdir(), 'onword test ')));
  try {
    return await use(folder);
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 5 });
  }
}
