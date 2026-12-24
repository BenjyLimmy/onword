// The verbs of everything that is an order of items: list, table, bars, cells.
import { LAST, Node, problem, rig } from '../../part/index.js';
import { nothing, quote } from '../../problems.js';
import { changeOrder } from './change-order.js';
import { matchKids } from './match-content.js';
import { compare, inOrder, isInOrder, liftOver } from './order.js';

/** How a swap is told: both are picked up, one goes over and one under, both are put down. */
const SWAP = { pick: 0.35, cross: 0.45, land: 0.85, all: 0.85 + LAST.move };

/** The position of a key, from 1, or null after telling what is wrong. */
function positionOf(node, key) {
  const rows = inOrder(node);
  if (key instanceof Node && rows.includes(key)) return rows.indexOf(key) + 1;
  const found = node.at(key);
  if (found.isNothing) return null;
  return rows.findIndex((r) => r === found || found.within(r) || found.nodes?.includes(r)) + 1;
}

const others = (node) => node.kids.filter((k) => !isInOrder(k));
const isInSight = (node) => rig.film && !rig.film.still && rig.film.onStage(node);

/** The words that a new piece copies, where the part lets them fly to it. */
function wordsToCopy(node, { copy, from } = {}) {
  if (!copy || !node.def.fly) return [];
  const words = [from].flat().flatMap((word) => word?.nodes ?? word ?? []);
  return words.filter((word) => word.def?.left);
}

/** What a message has just brought here, unless the author says where the new piece comes from. */
function messageWith(node, x, options) {
  if (x instanceof Node || Array.isArray(x) || options.from) return null;
  return rig.film?.delivered?.(node, x);
}

/** Its colour before it is there: it comes in it. The options that are left say how it comes. */
function dressNew(node, kids, x, options) {
  const { as, ...rest } = options;
  const message = messageWith(node, x, options);
  if (message) {
    // the word that has just come over a link is the one that stands here now
    rest.from = message;
    const hue = message.tracks.as.target() ?? null;
    if (as === undefined) for (const k of kids) k.change('as', hue, { known: true });
  }
  if (as !== undefined && as !== null) for (const k of kids) k.set({ as });
  return rest;
}

function letFly(node, kids) {
  const { film } = rig;
  if (!isInSight(node)) return;
  const isFlying = (k) => k.words && k.landed !== film && k.words.every((w) => film.onStage(w));
  const flying = kids.filter(isFlying);
  if (flying.length) node.def.fly.call(node, flying, Math.max(film.t, node.readyAt) + 0.25);
}

function checkCapacity(node, count) {
  const most = node.tracks.capacity?.target();
  if (!most || count <= most) return;
  problem(
    `${node.title} has room for ${most} and gets ${count}`,
    'take one out first, or give it a larger capacity',
  );
}

/** From place a to place b, counted from the end where they are negative. */
function rowsBetween(node, rows, range) {
  const [a, b] = range.map((v) => (v < 0 ? rows.length + 1 + v : v));
  if (a >= 1 && a <= b && b <= rows.length) return rows.slice(a - 1, b);
  problem(
    `${node.title} has nothing from ${range[0]} to ${range[1]}`,
    `it has ${rows.length} now, so from 1 to ${rows.length}`,
  );
  return [];
}

/** A pair of numbers is from the one to the other, also where .at() reads it as row and column. */
const isRange = (key) =>
  Array.isArray(key) && key.length === 2 && key.every((v) => typeof v === 'number');

/** What the keys of .keep() name. */
function keptParts(node, rows, keys) {
  const single = keys.flatMap((key) => (isRange(key) ? [key] : key));
  return single.flatMap((key) => {
    if (Array.isArray(key)) return rowsBetween(node, rows, key);
    const found = key instanceof Node ? key : node.at(key);
    return found.isNothing ? [] : (found.nodes ?? [found]);
  });
}

function recolour(kid, as) {
  if (as !== undefined) kid.as(as);
  else if (kid.hole && kid.tracks.as.target()) kid.as(null);
}

function newKid(node, [kid], isFilled, as) {
  if (!kid) return null;
  kid.maker ??= node;
  if (as !== undefined && isFilled) kid.set({ as });
  return kid;
}

/**
 * The verbs of a part whose kids stand in an order. Its def gives:
 * wrap(x): the kids for what an author hands in; same: tests (kid, value) from strict to loose, for
 * `.to()`; becomes(kid, value): the kid takes this value; key(kid): what it is sorted by;
 * perLine(): how many stand in one line, where there are several.
 */
export const ordered = {
  setKids(next, options) {
    return changeOrder(this, next, options);
  },

  push(x, options) {
    return this.insert(inOrder(this).length + 1, x, options);
  },

  /** x stands at position i from now on; what was there and after it makes room. */
  insert(i, x, options) {
    const kids = this.def.wrap.call(this, x);
    const at = typeof i === 'number' ? i : positionOf(this, i);
    if (!kids.length || at === null) return nothing;
    const rows = inOrder(this).filter((k) => !kids.includes(k));
    if (at < 1 || at > rows.length + 1) {
      problem(
        `${this.title} has no place ${at}`,
        `it has ${rows.length} now, so 1 to ${rows.length + 1}`,
      );
      return nothing;
    }
    for (const k of kids) k.maker ??= this;
    const how = dressNew(this, kids, x, options ?? {});
    const words = wordsToCopy(this, how);
    if (words.length) for (const k of kids) k.words = words;
    const order = [...rows.slice(0, at - 1), ...kids, ...rows.slice(at - 1)];
    this.setKids([...others(this), ...order], words.length ? undefined : how);
    letFly(this, kids);
    checkCapacity(this, order.length);
    return kids.length > 1 ? kids : kids[0];
  },

  /** Takes the last one out and returns it. */
  pop() {
    return removeFrom(this, -1);
  },
  /** Takes the first one out and returns it. */
  shift() {
    return removeFrom(this, 0);
  },

  /** The content becomes this: what is in both moves to its new place, new comes, missing leaves. */
  to(given, { as, ...options } = {}) {
    const { same, becomes, wrap } = this.def;
    const old = inOrder(this);
    const values = this.def.values?.call(this, given) ?? given;
    if (!Array.isArray(values)) {
      problem(
        `${this.title}.to() was given ${quote(values)}`,
        'give it the whole new content in [ ]',
      );
      return this;
    }
    const { next, left, take } = matchKids(old, values, same);
    values.forEach((value, i) => {
      const isWritten = value !== null && !(value instanceof Node);
      // the same place with another content: it changes where it stands
      if (!next[i] && isWritten && left.has(old[i])) {
        take(old[i], i);
        recolour(old[i], as);
      }
      if (!next[i]) next[i] = newKid(this, wrap.call(this, value), value !== null, as);
      else if (isWritten) becomes(next[i], value);
    });
    const rows = next.filter(Boolean);
    if (rows.length !== old.length || rows.some((k, i) => k !== old[i])) {
      this.setKids([...others(this), ...rows], options);
    }
    return this;
  },

  /**
   * Only these stay; the others leave, and what is left closes up in the middle: keep([8, 13])
   * from 8 to 13, keep(3), keep('ivy', 'zoe').
   */
  keep(...keys) {
    const rows = inOrder(this);
    const found = keptParts(this, rows, keys);
    const stay = rows.filter((r) => found.some((x) => x === r || x.within(r)));
    if (!stay.length) {
      if (!keys.length)
        problem(`${this.title}.keep() of nothing`, 'say which stay: keep([8, 13]) from 8 to 13');
      return this;
    }
    if (isInSight(this)) this.middle ??= rig.film.t;
    return this.setKids(this.kids.filter((k) => !isInOrder(k) || stay.includes(k)));
  },

  /** By its text, numbers by size; or by(a, b) as in an array's sort. */
  sort(by = compare) {
    const { key } = this.def;
    const rows = inOrder(this).sort((a, b) => by(key(a), key(b)));
    this.setKids([...others(this), ...rows]);
    return this;
  },

  /** The two are picked up, change places and are put down. */
  swap(i, j) {
    const [p, q] = [positionOf(this, i), positionOf(this, j)].sort((a, b) => a - b);
    if (!p || !q || p === q) return this;
    const rows = inOrder(this);
    const [a, b] = [rows[p - 1], rows[q - 1]];
    const next = this.kids.slice();
    next[this.kids.indexOf(a)] = b;
    next[this.kids.indexOf(b)] = a;
    if (!isInSight(this)) return this.setKids(next);
    const { film } = rig;
    const { t } = film;
    const at = Math.max(t, this.readyAt);
    const touch = (when, v) => {
      a.tracks.aside?.key(when, 0, v);
      b.tracks.aside?.key(when, 0, -v);
      this.touched.push(when);
    };
    for (const k of [a, b]) liftOver(k, at, SWAP.all);
    touch(at + SWAP.pick, 1);
    film.t = at + SWAP.cross;
    Node.prototype.setKids.call(this, next);
    film.t = t;
    touch(at + SWAP.land, 0);
    film.note(this, at, SWAP.all, 'arrange');
    film.sound('tick', at);
    film.sound('tick', at + SWAP.all - 0.2);
    this.ready = Math.max(this.ready, at + SWAP.all);
    return this;
  },

  /**
   * walk(from, to, each): the mark goes from one to the next until the next cue; each(position,
   * piece) runs at every one.
   */
  walk(...given) {
    const each = typeof given.at(-1) === 'function' ? given.pop() : null;
    const rows = inOrder(this);
    const [i, j] = [positionOf(this, given[0] ?? 1), positionOf(this, given[1] ?? rows.length)];
    if (!i || !j) return this;
    const list = i <= j ? rows.slice(i - 1, j) : rows.slice(j - 1, i).reverse();
    return this.visit(list, (x) => each?.(rows.indexOf(x) + 1, x));
  },
};

function removeFrom(node, i) {
  const k = inOrder(node).at(i);
  if (!k) {
    problem(`${node.title} is empty here`, 'push something first, or take this out');
    return nothing;
  }
  return node.unkid(k);
}
