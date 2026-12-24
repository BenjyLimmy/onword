// One term of a formula: a sign, a number, a word, a bar or an outline.
import { clamp, mix, part, problem, Swap, smooth } from '../../part/index.js';
import { quote } from '../../problems.js';
import { written } from '../shared/numbers.js';
import { drawTerm, lineWidth } from '../shared/tex/draw-term.js';
import { textWidth } from '../shared/tex/letter-widths.js';

/** Where the text of a value begins in its room. */
const startOf = (token, text, w, em) =>
  token.slot && token.side === 'right' ? w - textWidth(text) * em : 0;

function sharedLength(a, b) {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return n;
}

export const term = part('term', {
  args: ['text', 'token'],
  main: 'text',
  leaves: 0.25,
  enters: 0.35,
  ring: [11, 9],
  sizes: false,
  /**
   * `token` is what typeset() gives for it, `value` the number it shows when it stands for a value.
   */
  props: { text: 'fixed', token: 'text', value: 'number', struck: ['amount', 0] },
  size() {
    const { token } = this.now;
    const em = this.em / token.size;
    const h = token.kind === 'glyph' ? token.asc + token.desc : token.h;
    return { w: token.w * em, h: h * em };
  },
  draw(pen, s) {
    const hop = this.hops?.find(({ t, d }) => s.t > t && s.t < t + d);
    const y = hop ? -hop.up * this.em * Math.sin(Math.PI * smooth((s.t - hop.t) / hop.d)) : 0;
    pen.group({ y }, () => this.drawToken(pen, s));
    if (s.struck) {
      pen.line(-6, s.h + 4, s.w + 6, -4, {
        stroke: s.hue ? s.ink : 'ink',
        width: lineWidth(this.em),
        upTo: s.struck,
      });
    }
  },
  verbs: {
    /** Its neighbours stand where a held thing would; a brace clears the whole formula. */
    hold() {
      problem(
        `${this.title} is a term of a formula and holds nothing`,
        `write add(brace(work.at(${quote(this.text)}), 'what it is'))`,
      );
      return this;
    },
    to() {
      problem(
        'one term of a formula cannot be written anew by itself',
        "give the whole formula: f.to('...'); what stays keeps its place",
      );
      return this;
    },
    drawToken(pen, s) {
      const { token } = s;
      if (!(token instanceof Swap)) {
        this.drawFace(pen, s, token);
        return;
      }
      const { from, to, p } = token;
      if (from.slot && to.slot) {
        this.drawFace(pen, s, to);
        return;
      }
      if (from.kind === 'glyph' && to.kind === 'glyph' && this.drawGrowing(pen, s, token)) return;
      // the old one is gone before the new one is written there
      if (p < 0.4) {
        pen.group({ alpha: 1 - p / 0.4 }, () => this.drawFace(pen, s, from));
      } else {
        pen.group({ alpha: clamp((p - 0.45) / 0.4) }, () => this.drawFace(pen, s, to));
      }
    },
    drawFace(pen, s, token) {
      const { em } = this;
      const base = (token.asc / token.size) * em;
      if (!token.slot) {
        drawTerm(pen, token, { x: 0, y: 0, w: s.w, h: s.h }, { base, em, fill: s.ink });
        return;
      }
      const text = written(s.value, token.places);
      const style = { size: em, font: 'math', base: 'line', fill: s.ink };
      pen.text(text, startOf(token, text, s.w, em), base, style);
    },
    /**
     * 25 becomes 25.00: the digits they share are the same
     * digits, the others come or go. False when they share none.
     */
    drawGrowing(pen, s, { from, to, p }) {
      const { em } = this;
      const textOf = (token) => (token.slot ? written(s.value, token.places) : token.text);
      const old = textOf(from);
      const fresh = textOf(to);
      const n = sharedLength(old, fresh);
      if (!n || [...from.parts, ...to.parts].some(({ font }) => font !== 'math')) return false;
      const x = mix(startOf(from, old, s.w, em), startOf(to, fresh, s.w, em), p);
      const shared = old.slice(0, n);
      const next = x + textWidth(shared) * em;
      const base = (to.asc / to.size) * em;
      const style = { size: em, font: 'math', base: 'line', fill: s.ink };
      pen.text(shared, x, base, style);
      if (old.length > n && p < 0.3) {
        pen.group({ alpha: 1 - p / 0.3 }, () => pen.text(old.slice(n), next, base, style));
      }
      if (fresh.length > n) {
        pen.group({ alpha: clamp((p - 0.7) / 0.28) }, () =>
          pen.text(fresh.slice(n), next, base, style),
        );
      }
      return true;
    },
  },
});
