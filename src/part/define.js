// How a part is declared.

import { KINDS } from '../time/index.js';
import { Node } from './node.js';
import { isOptions, known } from './options.js';
import { rig } from './rig.js';
import { quietly } from './sounds.js';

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
  // what is made inside another part has the size that this one gives it
  const isSized = def.sizes !== false && (def.doc || def.layout || def.props?.size);
  const hidden = ['out', ...(isSized ? [] : ['size']), ...(def.hidden ?? [])];
  const named = Object.keys(props.kinds).filter((prop) => !hidden.includes(prop));
  const atStart = def.atStart ?? [];
  // named in the message about an option that does not exist, when it is made and later
  const offers = [...new Set([...takes, ...named])].filter((prop) => !hidden.includes(prop));
  const changes = named.filter((prop) => !atStart.includes(prop));
  const full = { ...def, takes, offers, changes, atStart, name, ...props };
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

/** Verbs that bring something into a part, and which of what they are given that is. */
const BRINGS = { push: 0, put: 0, add: 0, insert: 1 };

function addVerbs(Kind, def) {
  for (const [verb, fn] of Object.entries(def.verbs ?? {})) {
    const does = verb in BRINGS ? bringing(fn, BRINGS[verb]) : fn;
    const value = def.inner?.includes(verb) ? fn : strict(def, verb, does);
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

/** What a message has brought comes when that message is there. */
function bringing(fn, nth) {
  const does = function (...given) {
    const act = () => fn.apply(this, given);
    const what = given[nth];
    const words = what instanceof Node ? what.text : what;
    const isWords = typeof words === 'string' || typeof words === 'number';
    return isWords && words !== '' && rig.film ? rig.film.asItCame(this, words, act) : act();
  };
  return Object.defineProperty(does, 'length', { value: fn.length });
}

/** What a part does itself when something in it is set, silent with { sound: false } as in every part. */
const quietSet = (def, fn) =>
  function (props, options) {
    return quietly(options, `${def.name}.set()`, () => fn.call(this, props));
  };

/**
 * `options: { send: ['as', 'locked'] }` in a part: the options object given last to that verb may
 * hold these and no others; a verb without a line there takes none.
 * `objects: { send: 1 }`: so many arguments before it may be objects themselves.
 */
function strict(def, verb, fn) {
  if (verb === 'set') return quietSet(def, fn);
  const names = def.options?.[verb] ?? [];
  const objects = def.objects?.[verb] ?? (def.options?.[verb] ? 0 : fn.length);
  const sends = names.includes('locked');
  const takes = sends ? [...names, 'lands'] : names; // what sends something also takes lands: true
  return function (...given) {
    const isLast = given.length > objects && isOptions(given.at(-1));
    if (isLast) given.push(known(given.pop(), takes, `${def.name}.${verb}()`));
    const last = given.at(-1);
    if (!sends || !isOptions(last) || !('lands' in last)) return fn.apply(this, given);
    const { lands, ...rest } = last;
    const send = () => fn.apply(this, [...given.slice(0, -1), rest]);
    return lands ? rig.film.lands(this, send) : send();
  };
}
