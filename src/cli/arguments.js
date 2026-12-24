// The words of a command line: its options, and what is left without them.
import { parseArgs } from 'node:util';
import { near } from '../problems.js';
import { Stop } from '../system/index.js';

function refuseUnknown(command, written, options) {
  const known = Object.keys(options).map((name) => `--${name}`);
  if (!known.length) throw new Stop(`${command} has no option ${written}, and takes none`);
  const [nearest] = near(written, known);
  const all = known.length > 1 ? `; it takes ${known.join(', ')}` : '';
  throw new Stop(`${command} has no option ${written}: the nearest is ${nearest}${all}`);
}

function readValue({ rawName, value, inlineValue }, { type }) {
  if (type === 'boolean') {
    if (inlineValue) throw new Stop(`${rawName} takes nothing after it`);
    return true;
  }
  // the option behind it is not its value
  if (!value || (!inlineValue && value.startsWith('--'))) {
    throw new Stop(`${rawName} needs something after it`);
  }
  return value;
}

/**
 * @param {string} command for what is said when something is wrong
 * @param {string[]} args
 * @param {Object<string, { type: 'boolean' | 'string' }>} options those the command takes
 * @returns {{ words: string[], values: object }} words: all that is no option
 */
export function readArguments(command, args, options) {
  const { tokens } = parseArgs({
    args,
    options,
    strict: false,
    allowPositionals: true,
    tokens: true,
  });
  const words = [];
  const values = {};
  for (const token of tokens) {
    if (token.kind === 'positional') words.push(token.value);
    if (token.kind !== 'option') continue;
    const { name, rawName } = token;
    if (!Object.hasOwn(options, name)) refuseUnknown(command, rawName, options);
    values[name] = readValue(token, options[name]);
  }
  return { words, values };
}
