// The line at which a film breaks that the browser cannot read, also when it is in a file beside the film.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { whereItBreaks } from '../../src/cli/broken-file.js';
import { beginFile, lineText } from '../../src/problems.js';
import { same } from '../support/assert.js';
import { withTempFolder } from '../support/temp-folder.js';

const FILM = `import { film } from 'onword';
import {
  road,
} from './shapes/road.js';
export default film('t', () => road());
`;

/** What is found in the film that takes `road` from a file with this in it, and `name` from the one beside that. */
const foundWith = (road, names, what) =>
  withTempFolder(async (folder) => {
    mkdirSync(path.join(folder, 'shapes'));
    writeFileSync(path.join(folder, 'film.js'), FILM);
    if (road) writeFileSync(path.join(folder, 'shapes', 'road.js'), road);
    if (names) writeFileSync(path.join(folder, 'names.js'), names);
    const { line, ...more } = whereItBreaks(path.join(folder, 'film.js'), what);
    const told = [lineText(line ?? 0), more.what];
    beginFile('');
    return told;
  });

const ROAD = "import { NAME } from '../names.js';\nexport const road = () => NAME;\n";

test('broken file: an import of a file that is not there is told with the line that asks for it', async () => {
  const what = 'Failed to fetch dynamically imported module: http://127.0.0.1:1/film.js?1';
  same(await foundWith('', '', what), ['4', 'there is no file ./shapes/road.js']);
  same(await foundWith(ROAD, '', what), ['1 of shapes/road.js', 'there is no file ../names.js']);
});

test('broken file: a line that cannot be read is found in the file in which it is', async () => {
  const [line] = await foundWith(ROAD, "\n\nexport const NAME = 'a' 'b';\n", 'Unexpected string');
  same(line, '3 of names.js');
});

test('broken file: a name that nothing exports is found where it is asked for', async () => {
  const what = '../names.js has no "NAME"';
  const [line] = await foundWith(ROAD, 'export const NAMES = 1;\n', what);
  same(line, '1 of shapes/road.js');
});

test('broken file: a package, and a module of node, is told with the line that asks for it', async () => {
  const asked = async (given) => {
    const road = `import { box } from 'onword'; import x from '${given}';\nexport const road = box;\n`;
    return foundWith(road, '', 'Failed to resolve module specifier');
  };
  for (const given of ['node:fs', 'lodash', '@scope/pack', 'onword/parts'])
    same(await asked(given), ['1 of shapes/road.js', `a film cannot import '${given}'`]);
});

test('broken file: two imports in one line are both read', async () => {
  const road =
    "import { box } from 'onword'; import { NAME } from '../names.js';\nexport const road = box;\n";
  same(await foundWith(road, '', 'Failed to fetch'), [
    '1 of shapes/road.js',
    'there is no file ../names.js',
  ]);
});
