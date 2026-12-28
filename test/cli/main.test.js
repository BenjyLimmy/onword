// The command line: what is said of a call that cannot be, and the exit code of each end.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { command } from '../support/in-process.js';
import { cache } from '../support/own-cache.js';

const COMMANDS = ['words', 'check', 'make', 'look', 'parts', 'patterns', 'setup', 'clean'];
const REFUSED = 2;

const film = path.join(cache, 'film.js');
writeFileSync(
  film,
  "import { box, film, say, show } from 'onword';\nexport default film('A', {}, () => {\n  show(box('a'));\n  say`One two.`;\n});\n",
);

/** Runs a call that is refused, and gives what is said. */
async function refused(...words) {
  const { code, out } = await command(...words);
  same(code, REFUSED, `${words.join(' ')}: ${out}`);
  return out;
}

test('commands: without a word every command is told', async () => {
  const out = await refused();
  for (const name of COMMANDS) ok(out.includes(`onword ${name}`), `${name} is not told`);
});

test('commands: one that does not exist is named, and those that exist are told', async () => {
  for (const name of ['new', 'sentences', 'toString']) {
    const out = await refused(name, film);
    ok(out.startsWith(`there is no command "${name}"`), out);
    ok(out.includes('onword make'), out);
  }
});

test('commands: words, check, make and look ask for a film', async () => {
  for (const name of ['words', 'check', 'make', 'look']) {
    ok(/^which film\? give a file/.test(await refused(name)), name);
    const missing = await refused(name, 'nowhere.js');
    same(missing, 'there is no file nowhere.js');
  }
});

test('commands: an option without its value is named', async () => {
  same(await refused('make', film, '--out'), '--out needs something after it');
  same(await refused('look', film, '--from'), '--from needs something after it');
});

test('commands: an option that it does not have is named, with the nearest one', async () => {
  const nearest = {
    'check --al': '--all',
    'check --vioce': '--voice',
    'look --form': '--from',
    'make --output': '--out',
    'parts --nigth': '--night',
  };
  for (const [call, right] of Object.entries(nearest)) {
    const [name, option] = call.split(' ');
    const out = await refused(name, film, option, '1');
    ok(out.startsWith(`onword ${name} has no option ${option}: the nearest is ${right}`), out);
  }
  same(await refused('clean', '-x'), 'onword clean has no option -x, and takes none');
});

test('commands: an option is not taken for the value of the one before it', async () => {
  same(await refused('make', film, '--out', '--night'), '--out needs something after it');
  same(await refused('make', film, '--night=yes'), '--night takes nothing after it');
});

test('commands: a word too many is named', async () => {
  same(await refused('check', film, 'all'), '"all" is one word too many for onword check');
  same(await refused('clean', 'voice'), '"voice" is one word too many for onword clean');
});

test('commands: --help tells every command and is no mistake', async () => {
  for (const words of [['--help'], ['-h'], ['help'], ['make', '--help']]) {
    const { code, out } = await command(...words);
    same([code, out.includes('onword make <film.js>')], [0, true], words.join(' '));
  }
});

test('make: a folder that is not there is named before anything is done', async () => {
  const out = await refused('make', film, '--out', path.join(cache, 'nowhere', 'a.mp4'));
  same(out, `there is no folder ${path.join(cache, 'nowhere')}`);
});

test('patterns: without a name each stands there with the words that say when to use it', async () => {
  const { code, out } = await command('patterns');
  same(code, 0, out);
  ok(/^halving +\S.{20}/m.test(out), out);
  ok(out.includes('onword patterns <name>'), out);
});

test('patterns: a name that does not exist is told together with those that do', async () => {
  const out = await refused('patterns', 'nothing');
  ok(/^there is no pattern "nothing"; there is .*\bhalving\b/.test(out), out);
});
