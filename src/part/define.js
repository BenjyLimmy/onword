// How a part is declared.

import { KINDS } from '../time/index.js';
import { Node } from './node.js';
import { isOptions, known } from './options.js';
import { rig } from './rig.js';

/** The props of every part. */
const COMMON = {
  as: 'colour',
  state: 'text',
  label: 'text',
  size: 'fixed',
  out: ['amount', 0],
};

/**
 * Declares a part and returns the function that makes one.
 * @param {string} name
 * @param {object} def  see docs/making-a-part.md
 */
export function part(name, def) {
  const props = readProps(name, { ...COMMON, ...def.props });
  const takes = Array.isArray(def.args)
    ? def.args.map((a) => a.replace('...', ''))
    : (def.takes ?? []);
  const named = Object.keys(props.kinds).filter(
    (prop) => prop !== 'out' && (prop !== 'size' || def.sizes !== false),
  );
  // named in the message about an option that does not exist
  const offers = [...takes, ...named];
  const full = { ...def, takes, offers, name, ...props };
  const Kind = class extends Node {};
  addVerbs(Kind, full);
  addGetters(Kind, full);
  const make = (...given) => new Kind(full, given);
  make.def = full;
  return make;
}

/** From `prop: kind` and `prop: [kind, default]`: the kind, the default and the blend of each. */
function readProps(name, props) {
  const kinds = {};
  const defaults = {};
  const blends = {};
  for (const [prop, given] of Object.entries(props)) {
    const [kind, first] = Array.isArray(given) ? given : [given];
    if (!KINDS[kind]) {
      throw new Error(
        `part ${name}: prop ${prop} has the unknown kind "${kind}"; the kinds are ${Object.keys(KINDS).join(', ')}`,
      );
    }
    kinds[prop] = kind;
    defaults[prop] = first;
    blends[prop] = KINDS[kind].blend;
  }
  defaults.size ??= 'm';
  return { kinds, defaults, blends };
}

function addVerbs(Kind, def) {
  for (const [verb, fn] of Object.entries(def.verbs ?? {})) {
    const value = def.options?.[verb] ? strict(def, verb, fn) : fn;
    Object.defineProperty(Kind.prototype, verb, { value, writable: true, configurable: true });
  }
}

function addGetters(Kind, def) {
  for (const [prop, fn] of Object.entries(def.get ?? {})) {
    Object.defineProperty(Kind.prototype, prop, {
      get() {
        return fn.call(this, this.read(), this.home?.parent?.read());
      },
    });
  }
}

/**
 * `options: { send: ['as', 'locked'] }` in a part: the options object given last to that verb may
 * hold these and no others.
 * `objects: { send: 1 }`: so many arguments before it may be objects themselves.
 */
function strict(def, verb, fn) {
  const names = def.options[verb];
  const objects = def.objects?.[verb] ?? 0;
  const sends = names.includes('locked');
  const takes = sends ? [...names, 'lands'] : names; // what sends something also takes lands: true
  return function (...given) {
    const last = given.at(-1);
    if (given.length > objects && isOptions(last)) known(last, takes, `${def.name}.${verb}()`);
    if (!sends || !isOptions(last) || !('lands' in last)) return fn.apply(this, given);
    const { lands, ...rest } = last;
    const send = () => fn.apply(this, [...given.slice(0, -1), rest]);
    return lands ? rig.film.lands(this, send) : send();
  };
}
