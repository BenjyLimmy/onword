// The verbs that every part has for the author of a film.

import { called, near, nothing, quote } from '../problems.js';
import { Node } from './node.js';
import { isOptions, known } from './options.js';
import { problem, rig } from './rig.js';
import { Span } from './span.js';

/** Every prop goes back in the same time. */
const RESET_S = 0.35;
const MOST_PIECES = 999;

function byTextOrPlace(key) {
  if (typeof key === 'number') return this.kids[key - 1];
  return this.kids.find((k) => k.text === String(key));
}

function keysOfKids() {
  const texts = this.kids.map((k) => k.text).filter(Boolean);
  return texts.length ? texts : this.kids.map((_, i) => i + 1);
}

function markPiece(node, what, options) {
  if (options) known(options, ['hold'], 'mark()');
  const target = markedBy(node, what);
  if (target !== nothing) rig.film.mark(target, options);
}

function markedBy(node, what) {
  if (what === undefined) return node;
  if (what instanceof Node) return what;
  const hasPieces = node.def.find || node.kids.length;
  // its own words
  if (typeof what === 'string' && !hasPieces && node.text.includes(what)) return node;
  return node.at(what);
}

const isPiece = (found) => found instanceof Node || (Array.isArray(found) && found.length > 0);

/** Whether a key counts from the end: 'last', -1, or a range with one of them. */
const isFromEnd = (key) =>
  key.some(
    (k) => k === 'last' || (typeof k === 'number' && k < 0) || (Array.isArray(k) && isFromEnd(k)),
  );

/**
 * The key with positions from 1 in place of those from
 * the end; the same key when nothing has a position.
 */
function countedFromStart(key, find) {
  let count = 0;
  while (count < MOST_PIECES && isThere(find(count + 1))) count++;
  if (!count) return key;
  const position = (k) => {
    if (k === 'last') return count;
    return k < 0 ? count + 1 + k : k;
  };
  return key.map((k) => (Array.isArray(k) ? k.map(position) : position(k)));
}

const isThere = (found) => !!found && !found.isNothing && !(Array.isArray(found) && !found.length);

/**
 * What to write where something has no room for a held thing at its side, or null where it has. A
 * piece stands among its neighbours: only one that says `holds: true` is given room by its whole.
 */
function insteadOfHolding(node, part) {
  const { holds, doc } = node.def;
  if (typeof holds === 'string') return holds;
  if (holds ?? doc) return null;
  const words = quote(part?.text || 'what it is');
  return `for words beside it write add(brace(piece, ${words})), for a part show it and add(link(piece, part)); or let the whole ${(node.owner ?? node).whole.def.name} hold it`;
}

export const authorVerbs = {
  /** Its content becomes this. */
  to(value, options) {
    this.change(this.def.main ?? 'label', value, options);
    return this;
  },

  set(props) {
    for (const [name, value] of Object.entries(props)) {
      if (this.tracks[name]) this.change(name, value);
      else known({ [name]: 1 }, this.def.offers, this.title);
    }
    return this;
  },

  as(name) {
    return this.set({ as: name ?? null });
  },

  /**
   * It no longer counts: it stays where it is, pale and without a fill, until back() or reset().
   */
  out() {
    return this.set({ out: 1 });
  },

  back() {
    return this.set({ out: 0 });
  },

  /** A piece, by its text or its position from 1; -1 or 'last' is the last one. */
  at(...key) {
    const find = (...k) => (this.def.find ?? byTextOrPlace).call(this, ...k);
    let found = find(...key);
    if (!isPiece(found) && isFromEnd(key)) found = find(...countedFromStart(key, find));
    if (found instanceof Node) return found;
    if (isPiece(found)) return found.length === 1 ? found[0] : this.span(found);
    const keys = (this.def.keys ?? keysOfKids).call(this);
    problem(
      `${this.title} has no piece ${key.map(quote).join(', ')}`,
      keys.length ? `it has ${near(key[0], keys).map(quote).join(', ')}` : 'it has no pieces',
    );
    return nothing;
  },

  span(nodes) {
    this.spans ??= new Map();
    const key = nodes.map((n) => n.id).join();
    if (!this.spans.has(key)) this.spans.set(key, new Span(this, nodes));
    return this.spans.get(key);
  },

  /** mark(), mark('a piece'), mark(piece), each with options as the last argument. */
  mark(what, options) {
    const onlyOptions = isOptions(what) && options === undefined;
    if (onlyOptions) markPiece(this, undefined, what);
    else markPiece(this, what, options);
    return this;
  },

  hold(part, options) {
    if (options) known(options, ['side', 'from', 'copy'], 'hold()');
    const instead = insteadOfHolding(this, part);
    if (instead) {
      const what = part?.title ?? quote(part);
      problem(`${called(this, rig.film)} cannot hold ${what}: there is no room beside it`, instead);
      if (part instanceof Node) part.told = true; // or it is told again as never shown
      return part;
    }
    rig.film.attach(part, this, { held: true, side: 'bottom', ...options });
    return part;
  },

  drop(part) {
    for (const x of part ? [part] : [...this.extras.target()]) {
      if (x.def.name !== 'brace') rig.film.leave(x);
    }
    return part ?? this;
  },

  /** Back to what it was when it was first shown. */
  reset() {
    const t = this.shown;
    for (const name of this.names) {
      this.change(name, this.tracks[name].target(t), { d: RESET_S, known: true });
    }
    for (const kid of new Set([...this.members.target(t), ...this.kids])) {
      if (kid.maker === this) kid.reset();
    }
    if (this.def.arrange) this.setKids(this.members.target(t));
    return this;
  },
};
