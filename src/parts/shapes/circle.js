// The shape `circle`: it can be cut into slices, opened, and laid out as nearly a rectangle.
import { amount, clamp, problem, rig, smooth } from '../../part/index.js';
import { quote } from '../../problems.js';
import { linear } from '../../time/index.js';
import { outlined } from '../shared/strokes.js';
import { circleForm, laidOutline } from './circle-form.js';
import { faceColour, faceShare, lineShare, shapeKind } from './kind.js';
import { middleBetween } from './points.js';
import { side } from './side.js';
import { sunkShapes } from './sunk-shapes.js';

const WHOLE_FORM = { n: 0, open: [false, false], shut: false };

/** Half a circle in slices as one ring: along its rim, and back over every tip. */
const sliceOutline = ({ rim, tips }) => [
  ...rim,
  ...tips
    .flatMap((tip, i) => [rim[i], tip])
    .reverse()
    .slice(0, -1),
];

/**
 * The sides of a circle in this form. `hasRimWords`: words at
 * the rim give way to those at top and bottom when it opens.
 */
function sidesOfForm(form, r, hasRimWords) {
  const [upper, lower] = form.halves;
  const opened = Math.max(...form.open);
  const top = Math.max(...upper.rim.map(([, y]) => y));
  const bottom = -Math.max(...lower.rim.map(([, y]) => -y));
  const halfSeen = (i) => (hasRimWords ? smooth(clamp(form.open[i] * 1.6 - 0.6)) : 1);
  const radiusSeen = 1 - smooth(clamp(opened * 4));
  const left = [upper.rim[0], lower.rim[0]];
  const right = [upper.rim.at(-1), lower.rim.at(-1)];
  const middleX = (rim) => (rim[0][0] + rim.at(-1)[0]) / 2;
  const diagonal = Math.SQRT1_2;
  return {
    rim: {
      line: [...upper.rim, ...[...lower.rim].reverse().slice(1)],
      at: [-r * diagonal, r * diagonal],
      out: [-diagonal, diagonal],
      seen: 1 - smooth(clamp(opened * 3)),
      solid: opened > 0 || form.shut > 0 ? 0 : 1,
    },
    top: { line: upper.rim, at: [middleX(upper.rim), top], out: [0, 1], seen: halfSeen(0) },
    bottom: { line: lower.rim, at: [middleX(lower.rim), bottom], out: [0, -1], seen: halfSeen(1) },
    radius: {
      line: [
        [0, 0],
        [r, 0],
      ],
      at: [r / 2, 0],
      out: [0, -1],
      seen: radiusSeen,
      solid: radiusSeen,
    },
    left: {
      line: left,
      at: middleBetween(...left),
      out: [-1, 0],
      seen: form.shut,
      solid: form.shut,
    },
    right: {
      line: right,
      at: middleBetween(...right),
      out: [1, 0],
      seen: form.shut,
      solid: form.shut,
    },
  };
}

/**
 * The faces of half a circle: in one piece as long as it is round, slice by slice when it is open.
 */
function drawHalfFace(pen, form, i, toPx, colour, sunkHues) {
  const { rim, tips } = form.halves[i];
  const perSlice = form.T / form.pieces;
  const fillFace = (points, hue) =>
    pen.poly(points.map(toPx), { closed: true, fill: hue, stroke: hue, width: 'hair' });
  const fillSlice = (nth, hue) => {
    const start = nth * perSlice;
    fillFace([tips[start], ...rim.slice(start, start + perSlice + 1)], hue);
  };
  if (form.open[i] === 0) {
    fillFace([tips[0], ...rim], colour);
  } else {
    for (let nth = 0; nth < form.pieces; nth++) {
      fillSlice(nth, colour);
    }
  }
  // all slices of a hue as one thing, or the seams would show
  for (const { hue, alpha, isAt } of sunkHues) {
    pen.group({ alpha }, () => {
      for (let nth = 0; nth < form.pieces; nth++) {
        if (isAt(i, (nth + 0.5) / form.pieces)) fillSlice(nth, hue);
      }
    });
  }
}

/** The two straight edges of every slice; those of a new cut come in slowly. */
function drawCuts(pen, form, { rim, tips }, toPx, stroke) {
  if (form.lines <= 0) return;
  const perSlice = form.T / form.pieces;
  const drawEdge = (tip, edge) => {
    const strength = edge % form.before === 0 ? 1 : form.fresh;
    if (strength <= 0) return;
    pen.group({ alpha: strength * form.strong }, () =>
      pen.line(...toPx(tips[tip]), ...toPx(rim[edge]), {
        stroke,
        width: form.width,
        upTo: form.lines,
      }),
    );
  };
  for (let nth = 0; nth < form.pieces; nth++) {
    const start = nth * perSlice;
    const end = start + perSlice;
    drawEdge(start, start);
    drawEdge(end - 1, end);
  }
}

export const circle = shapeKind('circle', {
  /**
   * `forms` are all changes of its form, `run` is how many
   * of them are done; `sunk`: what lay on it has sunk in.
   */
  hidden: ['forms', 'run', 'sunk'],
  props: { r: ['number', 1], forms: ['fixed', []], run: ['number', 0], sunk: ['amount', 0] },
  outline(s) {
    const form = this.form(s);
    const hasRimWords = this.kids.some(
      (kid) => kid.def === side.def && kid.tracks.key.target() === 'rim' && amount(kid.read().text),
    );
    const sides = sidesOfForm(form, s.r, hasRimWords);
    const [upper, lower] = form.halves;
    const isRound = !(form.shut > 0 || Math.max(...form.open) > 0);
    return {
      form,
      rings: isRound ? [sides.rim.line] : [sliceOutline(upper), sliceOutline(lower).reverse()],
      middle: [0, 0],
      sides,
    };
  },
  draw(pen, s, up) {
    const { form, put, rings } = this.geometry();
    const boardToPx = this.px(s, up);
    const toPx = (point) => boardToPx(put(point));
    const drawn = lineShare(s);
    const inks = this.inkOf(s);
    const face = faceColour(inks, s);
    const colours = [face, [face, inks[1], 0.4 * form.tinted]];
    const alpha = faceShare(s) * clamp(drawn * 2 - 1);
    const stroke = s.hue ? s.tone.line : 'ink';
    const outlines = form.shut > 0 ? [laidOutline(form).map(put)] : rings;
    outlined(pen, s.marked, (ink, width) => {
      for (const points of outlines) {
        pen.poly(points.map(boardToPx), { closed: true, stroke: ink, width });
      }
    });
    const sunkHues = s.sunk > 0 ? this.sunkHues(s.sunk) : [];
    form.halves.forEach((half, i) => {
      if (alpha > 0) {
        pen.group({ alpha }, () => drawHalfFace(pen, form, i, toPx, colours[i], sunkHues));
      }
      drawCuts(pen, form, half, toPx, stroke);
      pen.poly(half.rim.map(toPx), { stroke, width: 'normal', upTo: drawn });
    });
  },
  get: {
    slices() {
      return this.form().seen;
    },
  },
  verbs: {
    /** What it looks like now, between two forms. */
    form(s = this.read()) {
      const { forms, run, r } = s;
      if (!forms.length) return circleForm(WHOLE_FORM, WHOLE_FORM, 1, r);
      const i = clamp(Math.floor(run + 1e-9), 0, forms.length - 1);
      return circleForm(forms[i].from, forms[i].to, clamp(run - i), r);
    },
    /** The form it goes to last. */
    last() {
      return this.tracks.forms.target().at(-1)?.to ?? WHOLE_FORM;
    },
    /** Into n slices; once more, and thinner: each slice is cut again. */
    cut(n = 8) {
      const now = this.last();
      if (!(Number.isInteger(n) && n >= 4 && n % 2 === 0 && n <= 256)) {
        problem(
          `${this.title}.cut(${quote(n)}) needs an even number of slices from 4 to 256`,
          'cut(8)',
        );
        return this;
      }
      if (now.n && (n % now.n || n === now.n)) {
        problem(
          `a circle in ${now.n} slices cannot be cut into ${n}`,
          `each slice is cut again: cut(${now.n * 2}) or cut(${now.n * 4})`,
        );
        return this;
      }
      return this.go({ ...now, n }, now.n ? 1.3 : 0.9);
    },
    /**
     * The slices of the upper half stand side by side on the
     * rim, which lies flat now: 'top', 'bottom', or both.
     */
    open(which) {
      const now = this.last();
      if (which !== undefined && which !== 'top' && which !== 'bottom') {
        problem(
          `a circle opens at the 'top' or the 'bottom', not ${quote(which)}`,
          "open('top'), or open() for both",
        );
        return this;
      }
      if (!now.n) {
        problem(`${this.title} is opened before it is cut`, 'write cut(8) at an earlier word');
        return this;
      }
      const open = [now.open[0] || which !== 'bottom', now.open[1] || which !== 'top'];
      return this.go({ ...now, open }, 1.4);
    },
    /**
     * The two halves side by side, one turned into the other:
     * nearly a rectangle, half the rim long and a radius high.
     */
    lay() {
      const now = this.last();
      if (!now.n) {
        problem(`${this.title} is laid out before it is cut`, 'write cut(8) at an earlier word');
        return this;
      }
      const isOpen = now.open[0] && now.open[1];
      return this.go({ ...now, open: [true, true], shut: true }, isOpen ? 1.1 : 1.8);
    },
    /** Back into a circle. */
    fold() {
      return this.go({ ...this.last(), open: [false, false], shut: false }, 1.8);
    },
    /**
     * To another form in `need` seconds or more. Two
     * changes at the same word become one, and take longer.
     */
    go(to, need) {
      const { film } = rig;
      const { forms, run } = this.tracks;
      const done = forms.target();
      const last = done.at(-1);
      const t = film ? Math.max(film.t, this.readyAt) : 0;
      if (!film?.onStage(this)) {
        this.change('forms', [{ from: to, to }]);
        this.change('run', 1);
        return this;
      }
      const joins = last && last.t === t;
      const next = { from: joins ? last.from : this.last(), to, t };
      const least = joins ? Math.max(need, Math.min(2.4, run.keys.pop().d + need * 0.6)) : need;
      this.change('forms', [...(joins ? done.slice(0, -1) : done), next], { t });
      this.change('run', done.length + (joins ? 0 : 1), {
        t,
        d: film.still ? 0 : clamp(film.long(t) * 0.72, least, least * 1.6),
        ease: linear,
      });
      this.movedAt = [...(this.movedAt ?? []), t];
      return this;
    },
    to(r, options) {
      return this.goThere({ r }, options);
    },
    /**
     * The shapes that lie on it sink into it: every slice keeps the colour of the one it lay under.
     */
    take(...given) {
      const { film } = rig;
      const shapes = given.flatMap((x) => x.list ?? [x]);
      this.sunk = sunkShapes(this, shapes);
      this.setOwn({ sunk: 1 });
      for (const shape of shapes) {
        if (film.onStage(shape)) film.remove(shape);
      }
      return this;
    },
    /** The colours that sank in, each with its strength and where it is. */
    sunkHues(share) {
      const { hues, at } = this.sunk;
      return hues.map(({ hue, alpha }, nth) => ({
        hue,
        alpha: share * alpha,
        isAt: (half, along) => at(half, along) === nth,
      }));
    },
  },
  afterLabel(where) {
    if ((where !== 'left' && where !== 'right') || this.last().shut) return;
    problem(
      `${this.title} has no ${where} side while it is round`,
      'lay() it out first; a round one has radius, rim, top and bottom',
    );
  },
});
