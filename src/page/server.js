// The server that feeds the page from disk, on this machine only and under an address that only this run knows.
import { randomBytes } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { NAME } from '../project.js';
import { ROOT } from '../system/index.js';

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
};
/** Where a film file imports this program by its name. It is replaced here because a worker has no import map. */
const IMPORT = new RegExp(`(\\bfrom\\s*|\\bimport\\s*\\(?\\s*)(['"])${NAME}\\2`, 'g');

/**
 * Three kinds of address: /<secret>/rig/... is a file of this program, /<secret>/film/... any file of the disk, with its imports resolved when it is a script,
 * /<secret>/extra/<name> what `extra` holds under that name: a function that gives the bytes.
 * @param {Map<string, Promise<Buffer>>} [files] keeps what was read of the disk, so that whoever asks later gets the same, also when the file has changed; without it each asks the disk
 * @returns {Promise<{ server, extra: Map<string, () => Promise<Buffer>>, base: string }>}
 */
export async function serve(files) {
  const secret = randomBytes(8).toString('hex');
  const extra = new Map();
  const bytesOf = (file) => {
    if (!files) return readFile(file);
    if (!files.has(file)) files.set(file, readFile(file));
    return files.get(file);
  };
  const film = async (at) => {
    const body = await bytesOf(`/${at}`);
    if (!/\.m?js$/.test(at)) return body;
    return body.toString().replace(IMPORT, `$1$2/${secret}/rig/src/index.js$2`);
  };
  const read = (kind, at) => {
    if (kind === 'rig') return readFile(path.join(ROOT, at));
    if (kind === 'film') return film(at);
    return extra.get(at)();
  };
  const server = createServer(async (request, answer) => {
    const { pathname } = new URL(request.url, 'http://x');
    const [, key, kind, ...rest] = decodeURIComponent(pathname).split('/');
    const at = rest.join('/');
    try {
      if (key !== secret) throw new Error('not for you');
      const body = await read(kind, at);
      answer
        .writeHead(200, {
          'content-type': TYPES[path.extname(at)] ?? 'application/octet-stream',
          'cache-control': 'no-store',
        })
        .end(body);
    } catch {
      answer.writeHead(404).end();
    }
  });
  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', done);
  });
  return { server, extra, base: `http://127.0.0.1:${server.address().port}/${secret}` };
}

/**
 * Which of the files that `serve` keeps are not so on the disk any more.
 * @returns {Promise<{ file: string, at?: Date }[]>} at: when it was changed; none when it is gone
 */
export async function changedOf(files) {
  const all = [...files].map(async ([file, kept]) => {
    const [was, is] = await Promise.all(
      [kept, readFile(file)].map((body) => body.catch(() => null)),
    );
    if (!was || is?.equals(was)) return [];
    return [{ file, at: is ? (await stat(file)).mtime : undefined }];
  });
  return (await Promise.all(all)).flat();
}
