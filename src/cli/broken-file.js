// Where a film file breaks that the browser cannot read: it does not say, node and the import lines do.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beginFile, lineIn } from '../problems.js';

/** import ... from './road.js', also over several lines, and import './road.js'. */
const IMPORTS = /^\s*(?:import|export)\b([^'"`;]*?)['"](\.{1,2}\/[^'"]+)['"]/gm;

const lineAt = (source, index) => source.slice(0, index).split('\n').length;

function syntaxLine(source) {
  const { stderr } = spawnSync(process.execPath, ['--input-type=module', '--check'], {
    input: source,
    encoding: 'utf8',
  });
  return Number(stderr.match(/^\[stdin\]:(\d+)/m)?.[1] ?? 0);
}

/** The film file and the files that it takes something from, each with its source and its imports; `missing`: an import of a file that is not there. */
function filesFrom(full, seen = new Set()) {
  if (seen.has(full)) return [];
  seen.add(full);
  const source = readFileSync(full, 'utf8');
  const imports = [...source.matchAll(IMPORTS)].map((found) => ({
    given: found[2],
    file: path.resolve(path.dirname(full), found[2]),
    line: lineAt(source, found.index + found[0].length),
  }));
  const isThere = ({ file }) => existsSync(file);
  const own = { full, source, missing: imports.find((one) => !isThere(one)) };
  return [own, ...imports.filter(isThere).flatMap(({ file }) => filesFrom(file, seen))];
}

/**
 * @param {string} full the film file
 * @param {string} what what the browser says
 * @returns {object} the line, and for a file that is not there also what is said of it and the repair
 */
export function whereItBreaks(full, what) {
  beginFile(full);
  const files = filesFrom(full);
  for (const { full: file, missing } of files) {
    if (!missing) continue;
    const { given, line } = missing;
    const fix = 'write the path from this file, with its ending';
    return { line: lineIn(file, line), what: `there is no file ${given}`, fix };
  }
  const name = what.match(/ has no "(\w+)"/)?.[1];
  for (const { full: file, source } of files) {
    const asked = new RegExp(`\\b${name}\\b`);
    const line = name
      ? source.split('\n').findIndex((text) => asked.test(text)) + 1
      : syntaxLine(source);
    if (line) return { line: lineIn(file, line) };
  }
  return {};
}
