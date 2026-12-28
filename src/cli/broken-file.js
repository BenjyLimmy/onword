// Where a film file breaks that the browser cannot read: it does not say, node and the import lines do.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beginFile, lineIn } from '../problems.js';
import { NAME } from '../project.js';

/** import ... from './road.js', also over several lines or behind another one, and import './road.js'. */
const IMPORTS = /(?:^|;)\s*(?:import|export)\b(?:[^'"`;]*?\bfrom)?\s*['"]([^'"]+)['"]/gm;
const isBeside = ({ given }) => /^\.{1,2}\//.test(given);
/** The name of a package, or of a module of node: there is none in a browser. */
const isPackage = ({ given }) => given !== NAME && /^(?:node:|@?\w[\w.-]*(?:\/|$))/.test(given);

const lineAt = (source, index) => source.slice(0, index).split('\n').length;

function syntaxLine(source) {
  const { stderr } = spawnSync(process.execPath, ['--input-type=module', '--check'], {
    input: source,
    encoding: 'utf8',
  });
  return Number(stderr.match(/^\[stdin\]:(\d+)/m)?.[1] ?? 0);
}

/** The film file and the files that it takes something from, each with its source and its imports; `missing`: an import of a file that is not there, `foreign`: one of a package. */
function filesFrom(full, seen = new Set()) {
  if (seen.has(full)) return [];
  seen.add(full);
  const source = readFileSync(full, 'utf8');
  const all = [...source.matchAll(IMPORTS)].map((found) => ({
    given: found[1],
    file: path.resolve(path.dirname(full), found[1]),
    line: lineAt(source, found.index + found[0].length),
  }));
  const imports = all.filter(isBeside);
  const isThere = ({ file }) => existsSync(file);
  const missing = imports.find((one) => !isThere(one));
  const own = { full, source, missing, foreign: all.find(isPackage) };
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
  for (const { full: file, missing, foreign } of files) {
    if (missing) {
      const fix = 'write the path from this file, with its ending';
      const { given, line } = missing;
      return { line: lineIn(file, line), what: `there is no file ${given}`, fix };
    }
    if (foreign) {
      const fix = `a film runs in a browser: take things from ${NAME}, and from files beside the film by their path`;
      const { given, line } = foreign;
      return { line: lineIn(file, line), what: `a film cannot import '${given}'`, fix };
    }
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
