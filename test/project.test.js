// What holds for the repository as a whole.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ROOT } from '../src/system/index.js';
import { ok, same } from './support/assert.js';

const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
const filesIn = (folder) =>
  readdirSync(path.join(ROOT, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(ROOT, path.join(entry.parentPath, entry.name)))
    .sort();

/** A program without its comments and docstrings, and without the name of its own file in bin/. */
const codeOf = (file) =>
  read(file)
    .replace(/\/\*[\s\S]*?\*\/|"""[\s\S]*?"""|^\s*(\/\/|#).*$/gm, '')
    .replaceAll('bin/onword.js', '');

test('project: in the program its name stands in src/project.js alone, so that it can be changed there', () => {
  const programs = [...filesIn('src'), ...filesIn('bin')].filter((file) => /\.(js|py)$/.test(file));
  same(
    programs.filter((file) => /\bonword\b/.test(codeOf(file))),
    ['src/project.js'],
  );
});

test('project: what others made is in the notices, file by file', () => {
  const notices = read('THIRD_PARTY_NOTICES.md');
  const isOurs = (file) => /fonts\.css$|LICENSE/.test(file);
  const missing = filesIn('assets').filter(
    (file) => !isOurs(file) && !notices.includes(path.basename(file)),
  );
  same(missing, []);
});

test('project: every file that the package names is there, and nothing that Python or a film leaves', () => {
  const { bin, exports, files } = JSON.parse(read('package.json'));
  for (const file of [...Object.values(bin), ...Object.values(exports)])
    ok(read(file).length > 0, file);
  const there = readdirSync(ROOT);
  same(
    files.filter((name) => !there.includes(name)),
    ['!**/__pycache__', '!**/*.mp4'],
  );
});

test('project: it runs with one package, of exactly one version, because another browser draws other pixels', () => {
  const { dependencies, devDependencies } = JSON.parse(read('package.json'));
  same(Object.keys(dependencies), ['playwright-core']);
  for (const version of Object.values({ ...dependencies, ...devDependencies }))
    ok(/^\d+\.\d+\.\d+$/.test(version), version);
});

test('project: the lockfile has the versions of package.json, and a checksum for every package', () => {
  const { dependencies, devDependencies } = JSON.parse(read('package.json'));
  const { packages } = JSON.parse(read('package-lock.json'));
  const { '': own, ...others } = packages;
  same([own.dependencies, own.devDependencies], [dependencies, devDependencies]);
  for (const [name, version] of Object.entries({ ...dependencies, ...devDependencies }))
    same(others[`node_modules/${name}`].version, version, name);
  same(
    Object.keys(others).filter((name) => !/^sha512-/.test(others[name].integrity)),
    [],
  );
});

test('project: the workflow asks for no secret, may only read, and names each action by its commit', () => {
  const workflow = readFileSync(path.join(ROOT, '.github/workflows/test.yml'), 'utf8');
  ok(/^permissions:\n {2}contents: read$/m.test(workflow));
  ok(!/secrets\.|write/.test(workflow));
  const actions = [...workflow.matchAll(/uses: (\S+)/g)].map(([, action]) => action);
  ok(actions.length > 0);
  for (const action of actions) ok(/^actions\/[a-z-]+@[0-9a-f]{40}$/.test(action), action);
});
