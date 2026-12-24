// The server that feeds the page from disk, on this machine only and under an address that only this run knows.
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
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
 * @returns {Promise<{ server, extra: Map<string, () => Promise<Buffer>>, base: string }>}
 */
export async function serve() {
  const secret = randomBytes(8).toString('hex');
  const extra = new Map();
  const film = async (at) => {
    const body = await readFile(`/${at}`);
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
