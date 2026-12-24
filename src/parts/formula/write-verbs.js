// Takes a new form: finds the terms that stay, makes the new ones.
import { problem, rig } from '../../part/index.js';
import { near, quote } from '../../problems.js';
import { decimalsOf, readerOf, written } from '../shared/numbers.js';
import { typeset } from '../shared/tex/typeset.js';
import { pairRewritten, pairTerms } from './matching.js';
import { term } from './term.js';

/**
 * Seconds in which what stays goes to its new place,
 * and in which the new terms wait for it to leave.
 */
export const GLIDE_TIME = 0.8;
const WRITE_DELAY = 0.38;
/** How far a term that changes sides jumps, in em. */
const HOP_EM = 1.1;
const WRITE_HELP =
  "write it plainly, '(25 - 9) / (5 - 3) = 8', or as TeX in String.raw`...`; a \\name{...} takes a colour of the film";

/** A term that stands for a value counts as the number it is now. */
function numberNow(token, names) {
  if (!token.slot) return;
  const value = readerOf(names[token.slot])();
  token.number = typeof value === 'number' ? value : undefined;
}

/** The text of a term: that of a value is read anew at every moment. */
function textOf(token, names) {
  if (!token.slot) return token.text;
  const read = readerOf(names[token.slot]);
  return () => written(read(), token.places ?? decimalsOf(Number(read()) || 0));
}

function makeTerm(formula, token, text) {
  const node = term(text, token);
  node.maker = formula;
  node.em = formula.em;
  if (token.hue) node.as(token.hue);
  node.sourceHue = token.hue;
  return node;
}

const isDrawnAlike = (a, b) =>
  a.key === b.key && a.d === b.d && JSON.stringify(a.parts) === JSON.stringify(b.parts);

/** A term of the old form becomes this one of the new form. */
function takeOver(node, token, text) {
  if (!isDrawnAlike(node.tracks.token.target(), token)) {
    node.change('text', text);
    node.change('token', token, { d: GLIDE_TIME });
  }
  // the colour is the one of the new source; one that was given with .as() stays
  const { sourceHue: had } = node;
  const isFromSource = node.tracks.as.target() === rig.film?.colours[had];
  if (token.hue !== had && (token.hue || isFromSource)) node.as(token.hue ?? null);
  node.sourceHue = token.hue;
}

/** The nth term that changes sides jumps over the others, or under them. */
function hopAcross(node, nth, start) {
  if (nth < 0) return;
  node.hops ??= [];
  node.hops.push({ t: start, d: GLIDE_TIME, up: nth % 2 ? -HOP_EM : HOP_EM });
}

function delayEntrance(node, start) {
  for (const key of node.seen.keys) {
    if (key.d && key.t >= start - 1e-6) key.t += WRITE_DELAY;
  }
}

/** Tells of names that the source does not have. */
function tellUnusedNames(names, known, terms) {
  for (const name of Object.keys(names)) {
    if (!known?.[name] && !terms.some((token) => token.slot === name)) {
      problem(
        `${name} is given to a formula that does not name it`,
        `write ${name} or \\${name} in the formula, or take it out; its own options are size, as, label`,
      );
    }
  }
}

export const writeVerbs = {};

/** The terms of a source, or nothing after telling the author why not. */
export function composeForm(src, names, quiet) {
  const colours = Object.keys(rig.film?.colours ?? {});
  const slots = Object.fromEntries(Object.keys(names).map((name) => [name, '0']));
  try {
    return typeset(src, { colours, slots });
  } catch (error) {
    if (quiet) return null;
    const wrong = error.message.match(/\\([a-zA-Z]+)/)?.[1];
    const isUnknown = /Undefined control/.test(error.message) && wrong;
    const alike = colours.length ? ` (${near(wrong ?? '', colours).join(', ')})` : '';
    problem(
      `the formula ${quote(src)} cannot be read: ${error.message}`,
      isUnknown
        ? `\\${wrong} is not TeX and not a colour of this film${alike}; for a value write formula(..., { ${wrong} })`
        : WRITE_HELP,
    );
    return typeset('?', {});
  }
}

/**
 * `over`: a term between the same neighbours is written over
 * in its place. Gives the new terms, and when they come.
 */
export function writeForm(formula, src, names = {}, old, over = true) {
  const { film } = rig;
  const laid = composeForm(src, names);
  const form = { src, names, kids: [], laid };
  tellUnusedNames(names, old?.names, laid.terms);
  const before = old ? old.kids.map((kid) => kid.tracks.token.target()) : [];
  for (const token of before) numberNow(token, old.names);
  for (const token of laid.terms) numberNow(token, names);
  const { pairs, crossed } = pairTerms(before, laid.terms);
  if (over) pairs.push(...pairRewritten(before, laid.terms, pairs));

  const start = film && old ? Math.max(film.t, formula.readyAt) : undefined;
  const fresh = [];
  laid.terms.forEach((token, j) => {
    const pair = pairs.find(([, nth]) => nth === j);
    const text = textOf(token, names);
    let node = pair && old.kids[pair[0]];
    if (node) {
      takeOver(node, token, text);
    } else {
      node = makeTerm(formula, token, text);
      fresh.push(node);
    }
    if (start !== undefined) hopAcross(node, crossed.indexOf(j), start);
    if (token.slot) node.change('value', readerOf(names[token.slot]), { d: 0 });
    form.kids.push(node);
  });
  formula.change('form', form);
  formula.change('src', src);
  formula.setKids(form.kids);

  if (start === undefined || !film.onStage(formula)) return { fresh, start: undefined };
  if (!film.still && pairs.length) {
    for (const node of fresh) delayEntrance(node, start);
  }
  film.toRead(formula, start + 1);
  return { fresh, start };
}
