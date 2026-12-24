// The part `formula`: real mathematical typesetting whose terms are
// things: what stays glides, what is new can come out of the picture.
import { clamp, mix, part, problem, smooth } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { flightVerbs, flyTerms } from './flight.js';
import { areAlike, isSign } from './matching.js';
import { BAR_HEIGHT_EM, planRooms, roomVerbs } from './room-verbs.js';
import { layoutAt } from './values.js';
import { composeForm, GLIDE_TIME, writeForm, writeVerbs } from './write-verbs.js';

/** px of an em; an exponent has 0.7 of it. */
const EM_PX = { s: 52, m: 60, l: 84, xl: 120 };

const OWN_OPTIONS = ['size', 'as', 'state', 'label', 'from', 'copy'];
/** [options of its own, names that stand for values]. */
function splitOptions(options = {}) {
  const entries = Object.entries(options);
  const isOwn = ([key]) => OWN_OPTIONS.includes(key);
  return [
    Object.fromEntries(entries.filter(isOwn)),
    Object.fromEntries(entries.filter((entry) => !isOwn(entry))),
  ];
}

/** Where a layout begins in the room of the formula, in px: its left end and its baseline. */
function originOf(formula, laid, s) {
  const { em } = formula;
  const { w, at } = planRooms(formula);
  return {
    left: (s.w - w * em) / 2 + (at.get(laid) ?? 0) * em,
    base: s.h / 2 + BAR_HEIGHT_EM * em,
  };
}

export const formula = part('formula', {
  doc: `formula('(25 - 9) / (5 - 3) = 8', { size, as }): written plainly, or as TeX in String.raw. \\speed{8} takes a colour of the film.
A name in the options stands for a value: formula('0.99^k', { k }), k a value() or a function; its digits stay as many as it needs where it rests.
.to('new form', { k, from: [parts] }): equal terms glide to their new places, new ones fly in from the same numbers in those parts, which stay. add(f, { from: [parts], copy: true }) does it for the first form.
.at('h', 2) is the second h, .at('6h') a stretch: mark it, colour it, link it, focus on it, or say what it is: brace(work.at('8'), 'metres per second'). .cancel('9') strikes out every 9; the next form leaves them out.`,
  example: `const two = box('5 s, 25 m'), one = box('3 s, 9 m'), k = value(2);
const work = formula('(25 - 9) / (5 - 3)'), left = formula('0.99^k', { k });
show(col(one, two));
say\`Distance divided by time: \${() => add(work, { from: [one, two], copy: true })}sixteen metres in two seconds.\`;
say\`That \${() => work.to('(25 - 9) / (5 - 3) = \\\\speed{8}')}is eight. \${() => work.at('8').mark()}Eight metres per second.\`;
show(left);
say\`Every extra server \${() => k.to(100)}multiplies by the same number.\`;
say\`And one \${() => left.to('1 - 0.99^k ~= 0.63')}minus that is what remains.\`;`,
  colours: { speed: 'green' },
  args: (src, options) => {
    const [own, names] = splitOptions(options);
    return { src, names, ...own };
  },
  takes: ['names', 'from', 'copy'],
  main: 'src',
  hidden: ['names', 'form'],
  atStart: ['size'],
  props: { src: 'fixed', form: 'fixed', size: ['fixed', 'l'] },
  make({ src, names, from }) {
    if (from) {
      problem(
        'formula() itself takes nothing from a part',
        "say it where it comes into the picture: add(f, { from: [part], copy: true }), or f.to('...', { from: [part] })",
      );
    }
    this.em = EM_PX[this.now.size] ?? EM_PX.l;
    writeForm(this, src, names, null);
  },
  reads() {
    return Math.ceil(this.kids.filter((kid) => !isSign(kid.now.token)).length * 0.6);
  },

  size() {
    const { w, half } = planRooms(this);
    return { w: w * this.em, h: 2 * half * this.em };
  },
  arrange(_pen, s) {
    const { em } = this;
    const { form } = s;
    const laid = layoutAt(form, s.t);
    const { left, base } = originOf(this, laid, s);
    return s.kids.map(({ node }) => {
      const token = laid.terms[form.kids.indexOf(node)];
      if (!token) return { x: left, y: base, w: 1, h: 1 };
      const isGlyph = token.kind === 'glyph';
      return {
        x: left + token.x * em,
        y: base + (isGlyph ? token.y - token.asc : token.y) * em,
        w: token.w * em,
        h: (isGlyph ? token.asc + token.desc : token.h) * em,
        k: isGlyph ? token.size : 1,
      };
    });
  },
  /** What is written now, in the room of the widest form. */
  body(_pen, s) {
    const { em } = this;
    const track = this.tracks.form;
    const boxOf = (form) => {
      if (!form) return null;
      const laid = layoutAt(form, clock.t);
      const { left, base } = originOf(this, laid, s);
      return [left, base - laid.asc * em, laid.w * em, (laid.asc + laid.desc) * em];
    };
    const now = boxOf(track.target(clock.t));
    const i = track.indexBegun(clock.t);
    const p = i < 0 ? 1 : smooth(clamp((clock.t - track.keys[i].t) / GLIDE_TIME));
    const was = p < 1 ? boxOf(i ? track.keys[i - 1].to : track.first) : null;
    return was ? now.map((v, j) => mix(was[j], v, p)) : now;
  },

  /**
   * The nth stretch of terms that says the same as the key;
   * a number that is not written in it counts the terms.
   */
  find(key, nth = 1) {
    const wanted = composeForm(String(key), this.now.form.names, true)?.terms ?? [];
    const tokens = this.kids.map((kid) => kid.now.token);
    const isHere = (_, i) =>
      i + wanted.length <= tokens.length &&
      wanted.every((term, j) => areAlike(term, tokens[i + j]));
    const starts = wanted.length ? [...tokens.keys()].filter(isHere) : [];
    const start = starts[nth - 1];
    if (start !== undefined) return this.kids.slice(start, start + wanted.length);
    return typeof key === 'number' && !starts.length ? this.kids[key - 1] : null;
  },
  keys() {
    return this.kids
      .filter((kid) => kid.now.token.kind === 'glyph')
      .map((kid) => kid.now.token.slot ?? kid.text);
  },

  /** Its terms come out of other parts. */
  from(sources, start) {
    flyTerms(this, this.now.form.kids, sources, start, true);
  },

  inner: ['to'], // what is no name in the formula is told by write()
  verbs: {
    ...flightVerbs,
    ...roomVerbs,
    ...writeVerbs,
    to(src, options) {
      if (typeof src === 'function' || src?.isValue) {
        problem(
          'the text of a formula cannot be a function',
          "give the part that changes a name: formula('0.99^k', { k })",
        );
        return this;
      }
      const [{ from }, names] = splitOptions(options);
      const old = this.now.form;
      const { fresh, start } = writeForm(this, src, { ...old.names, ...names }, old, !from);
      const sources = [from ?? []].flat().filter((source) => source && !source.isNothing);
      if (sources.length && start !== undefined) flyTerms(this, fresh, sources, start, false);
      return this;
    },

    /** Strikes out every one of these terms: '9' in 9 + 6h - 9. The next form leaves them out. */
    cancel(...keys) {
      const struck = keys.flatMap((key) => {
        const all = everyMatch(this, key);
        if (!all.length) this.at(key); // it says what is wrong
        return all;
      });
      return this.wave(struck, (term) => term.setOwn({ struck: 1 }));
    },
  },
});

function everyMatch(formula, key) {
  const all = [];
  for (let nth = 1; ; nth++) {
    const found = formula.def.find.call(formula, key, nth);
    if (!found?.length) return all;
    all.push(...found);
  }
}
