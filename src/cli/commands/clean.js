// onword clean: removes what no film has used for a while.
import { existsSync, readdirSync, rmdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { CACHE, scratch } from '../../system/index.js';

const DAYS = 30;
const DAY_MS = 864e5;
const FOLDERS = ['chunks', 'sound', 'voice', 'films', 'parts'];

function removeIfEmpty(dir) {
  try {
    rmdirSync(dir);
  } catch {
    /* something is still in it */
  }
}

/** Removes the files under `dir` that are older than `limit`, and the folders that are empty then; counts both kinds of files into `sum`. */
function sweep(dir, limit, sum) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const at = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      sweep(at, limit, sum);
      removeIfEmpty(at);
      continue;
    }
    if (!entry.isFile() || entry.name === 'lock') continue;
    const { mtimeMs, size } = statSync(at);
    if (mtimeMs >= limit) {
      sum.kept += size;
      continue;
    }
    rmSync(at, { force: true });
    sum.files += 1;
    sum.removed += size;
  }
}

const megabytes = (bytes) => `${(bytes / 1e6).toFixed(0)} MB`;

/** A use renews the date of a file, so the date says when it was last of use. */
export function clean() {
  scratch(); // takes the leftovers of killed runs away
  const limit = Date.now() - DAYS * DAY_MS;
  const sum = { files: 0, removed: 0, kept: 0 };
  for (const name of FOLDERS) {
    const dir = path.join(CACHE, name);
    if (existsSync(dir)) sweep(dir, limit, sum);
  }
  console.log(
    `${sum.files} files not used for ${DAYS} days removed, ${megabytes(sum.removed)}; ${megabytes(sum.kept)} kept in ${CACHE}`,
  );
}
