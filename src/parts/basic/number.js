// The part number: a value with its unit, which counts.

import { PX, part, problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import {
  decimalsUpTo,
  decimalsWorthShowing,
  digits,
  formOf,
  isCurrency,
  isTight,
  withUnit,
} from '../shared/numbers.js';
import { keepDigits, restingDigits } from '../shared/readings.js';
import { roundWords } from '../shared/rings.js';
import { settleWidths, widthNow } from '../shared/steady-width.js';
import { isOnLines, UNSEEN_DIGITS, writeLetters } from './text-lines.js';

/** 'one|many' */
const unitForms = (unit) => (isCurrency(unit) ? [''] : String(unit ?? '').split('|'));

const valueStyle = (s) => ({ size: s.px, weight: 800, digits: 'even' });

function unitStyle(s) {
  if (isTight(s.unit)) return { size: Math.max(40, s.px * 0.62), weight: 700, gap: s.px * 0.06 };
  const isApart = s.unit && !isCurrency(s.unit);
  return { size: 40, weight: 600, gap: isApart ? 16 + s.px * 0.06 : 0 };
}

const widestUnit = (pen, s) =>
  Math.max(...unitForms(s.unit).map((form) => pen.measure(form, unitStyle(s))));

/** Decimals: what the author asked for, or as many as the numbers they wrote have; the same from the first frame to the last. */
function decimalsOf(node, s) {
  if (s.digits !== undefined && s.digits !== null) return s.digits;
  const { value } = node.tracks;
  if (value.live) return restingDigits(node);
  const numbers = value.values().filter((v) => typeof v === 'number');
  return Math.max(0, ...numbers.map((v) => decimalsUpTo(3, v)));
}

/** Room for the value and what stands before it. */
const numberWidth = (pen, s, decimals) =>
  pen.measure((isCurrency(s.unit) ? s.unit : '') + digits(s.value, decimals), valueStyle(s));

/** What goes on in even time is a quantity of the film, and others may follow it too. */
function needsValue(node, verb, given = 9) {
  problem(
    `${node.title} has no .${verb}(): a number that is shown only counts, with .to()`,
    `write const k = value(0) and show number(k), then k.${verb}(${quote(given)})`,
  );
  return node;
}

export const number = part('number', {
  doc: "number(n, { unit: 'row read|rows read', digits, size, as }): n may be a function or a value(). unit: one word, or 'one|many'; '%' and '\u00b0' stand close, '$' stands before. .to(n) counts there while the words about it are said",
  example: `const read = number(0, { unit: 'row read|rows read', size: 'xl' });
show(read);
say\`Without an index \${() => read.to(1000000)}the database reads every row there is.\`;
say\`With one, \${() => read.as('good').to(3)}it reads three.\`;
const n = value(1), quick = number(() => 100 * 0.99 ** n.now, { unit: '%' });
say\`Ask one server \${() => show(row(number(n, { unit: 'server|servers' }), quick))}and it is nearly always quick.\`;
say\`Ask a hundred, \${() => n.to(100)}and it is quick once in three.\`;`,
  args: ['value'],
  main: 'value',
  props: {
    value: ['count', 0],
    unit: ['fixed', ''],
    digits: ['fixed'],
    size: ['fixed', 'l'],
    typed: ['amount', 1],
  },
  size(pen, s) {
    const value = numberWidth(pen, s, decimalsOf(this, s));
    return { w: value + unitStyle(s).gap + widestUnit(pen, s), h: s.px * 1.2 };
  },
  draw(pen, s) {
    const style = unitStyle(s);
    const decimals = decimalsOf(this, s);
    const value = digits(s.value, decimals);
    const shown = isCurrency(s.unit) ? withUnit(value, s.unit) : value;
    const unit = isCurrency(s.unit) ? '' : formOf(s.unit, value);
    const fill = s.off > 0.5 ? 'muted' : s.ink;
    const room = widthNow(this) ?? numberWidth(pen, s, decimals);
    const whole = room + style.gap + widestUnit(pen, s);
    const right = (s.w - whole) / 2 + room;
    const base = s.h / 2 + s.px * 0.34;
    const halo = isOnLines(this) ? 'ground' : undefined;
    const onLine = { base: 'line', upTo: s.typed, halo };
    pen.text(shown, right, base, { ...valueStyle(s), ...onLine, align: 'right', fill });
    if (unit)
      pen.text(unit, right + style.gap, base, {
        ...style,
        ...onLine,
        fill: isTight(s.unit) ? fill : 'muted',
      });
  },
  counts() {
    return { value: this.read().value };
  },
  reading: (v) => decimalsWorthShowing(v),
  settle(film, setClock) {
    const pen = film.pen();
    const numbers = film.nodes.filter((x) => x.def === number.def && x.homes.length);
    const live = numbers.filter((x) => x.tracks.value.live && x.now.digits == null);
    keepDigits(film, setClock, live);
    for (const node of numbers) {
      const measured = () => {
        const s = node.read();
        const decimals = decimalsOf(node, s);
        return [digits(s.value, decimals), numberWidth(pen, s, decimals)];
      };
      const px = PX[node.now.size] ?? PX.l;
      settleWidths(
        film,
        setClock,
        node,
        measured,
        UNSEEN_DIGITS * pen.measure('0', valueStyle({ px })),
      );
    }
  },
  reads: () => 1,
  get: {
    ring() {
      return roundWords(this.read().px);
    },
  },
  verbs: {
    type: writeLetters,
    run(v) {
      return needsValue(this, 'run', v);
    },
    flow(rate) {
      return needsValue(this, 'flow', rate);
    },
  },
});
