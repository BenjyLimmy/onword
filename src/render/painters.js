// The workers in the page that draw, and the files they write into.

import { closeSync, openSync, readdirSync, readSync } from 'node:fs';
import path from 'node:path';
import { sideBySide } from '../system/index.js';

const MOST_PAINTERS = 4;

/** Runs in the page: `window.painters[i](name, argument)` asks a worker for an answer. */
function startWorkers([url, count]) {
  window.painters = Array.from({ length: count }, () => {
    const worker = new Worker(url, { type: 'module' });
    const waiting = new Map();
    let last = 0;
    worker.onmessage = ({ data: [id, value, error] }) => {
      const { done, fail } = waiting.get(id);
      waiting.delete(id);
      if (error) fail(new Error(error));
      else done(value);
    };
    worker.onerror = (event) => {
      for (const { fail } of waiting.values())
        fail(new Error(event.message || 'a draw worker did not start'));
    };
    return (name, argument) =>
      new Promise((done, fail) => {
        last++;
        waiting.set(last, { done, fail });
        worker.postMessage([last, name, argument]);
      });
  });
}

/**
 * Starts the workers, which load the fonts and the converter at once: `open` then takes no time.
 * `call` asks one of them, `all` each; there a function as argument gives every worker its own.
 */
export async function painters(view, count = sideBySide(MOST_PAINTERS)) {
  await view.page.evaluate(startWorkers, [`${view.base}/rig/src/render/worker.js`, count]);
  const call = (worker, name, argument) =>
    view.page.evaluate(
      ([worker, name, argument]) => window.painters[worker](name, argument),
      [worker, name, argument],
    );
  const all = (name, argument) =>
    Promise.all(
      Array.from({ length: count }, (_, worker) =>
        call(worker, name, typeof argument === 'function' ? argument(worker) : argument),
      ),
    );
  await all('warm');
  return { count, call, all };
}

function firstBytes(file, length) {
  const bytes = Buffer.alloc(length);
  const fd = openSync(file);
  const read = readSync(fd, bytes, 0, length, 0);
  closeSync(fd);
  return bytes.toString('utf8', 0, read);
}

/** The slots' files in the profile of the browser, known by the mark each of them starts with. */
export function slotFiles(profile, marks) {
  const folder = path.join(profile, 'Default', 'File System');
  const found = new Map();
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const file = path.join(entry.parentPath, entry.name);
    found.set(firstBytes(file, marks[0].length), file);
  }
  if (!marks.every((mark) => found.has(mark)))
    throw new Error(
      'the browser keeps its files elsewhere than before: src/render/painters.js, slotFiles()',
    );
  return marks.map((mark) => found.get(mark));
}
