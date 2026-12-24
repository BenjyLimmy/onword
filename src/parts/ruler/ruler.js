// The part `ruler`: a number line or a timeline, with
// things that stand on it, ride along it and happen on it.

import { clamp, mix, Node, part, problem, rig, smooth } from '../../part/index.js';
import { nothing, quote } from '../../problems.js';
import { clock } from '../../time/index.js';
import { text } from '../basic/text.js';
import { unitOnLine, withUnit } from '../shared/numbers.js';
import { event } from './event.js';
import { marksNow, markVerbs } from './marks.js';
import { endRooms, footOf, LANE_PX, lineColour, NUMBER_STYLE } from './measures.js';
import { checkedPlace, isClockTime, placeOf } from './places.js';
import { rider } from './rider.js';
import { rowsOfEvents, rowVerbs } from './rows.js';
import { countingWords, span } from './span.js';

const WIDTH_PX = { s: 1000, m: 1500, l: 1720, xl: 1720 };
const NO_ROW = { level: 0, lane: 0, shift: 0, w: 100 };

/** On its way from one row to another; its words jump while they are not seen. */
const rowBetween = (before, after, p, share) => ({
  w: after.w,
  lane: mix(before.lane ?? 0, after.lane ?? 0, share),
  level: mix(before.level ?? 0, after.level ?? 0, share),
  shift: p < 0.5 ? before.shift : after.shift,
});

/** What an author gets back for a kid: the part itself, not what carries it. */
const partOf = (kid) => (kid.def === rider.def ? kid.kids[0] : kid);

export const ruler = part('ruler', {
  doc: `ruler({ from: 0, to: 36, unit: 'm' }): a number line or a timeline; from: '09:00', to: '17:00' is one too. ticks: [0, 10, 36] or { 0: 'start', 36: 'end' } or false.
.put(part, place) stands a part on the line; the place may be a function, and the part then rides it: road.put(icon('car'), () => t.now ** 2). A second .put(car, 30) drives it there while the words are said.
.event(place, 'words', { as }) .span(a, b, 'words', { as }), whose words may be a function of its length, which then counts: .span(t, 30, (n) => \`\${n} s left\`), also in .to(): their words never lie on each other; a place may be a function here too, and spans that never meet share a row. now: 0 gives it a present, .to(12) moves it, and events are hollow until it has passed them.
.at('words') is an event, a span or a part on it. .set({ from, to }) zooms.`,
  example: `const day = ruler({ from: '09:00', to: '12:00', now: '09:00' });
show(day);
say\`At ten \${() => day.event('10:00', 'deploy')}the new version goes out.\`;
say\`Half an hour later \${() => day.event('10:30', 'first alarm', { as: 'bad' })}the first alarm rings.\`;
say\`For an hour \${() => day.span('10:30', '11:30', 'errors', { as: 'bad' })}one page in ten fails, \${() => day.to('11:30')}until somebody goes back to the old version.\`;`,
  colours: { bad: 'red' },
  args: [],
  main: 'now',
  inner: ['zoomNow'],
  ownLabel: false,
  props: {
    from: ['number', 0],
    to: ['number', 10],
    unit: ['fixed', ''],
    ticks: 'fixed',
    now: 'count',
  },
  options: { to: ['d'], event: ['as', 'state'], span: ['as', 'state'] },
  make({ from = 0, to = 10 }) {
    this.clocked = isClockTime(from) || isClockTime(to);
    for (const name of ['from', 'to', 'now']) {
      const track = this.tracks[name];
      track.first = placeOf(track.first);
    }
    if (!(placeOf(to) > placeOf(from))) {
      problem(
        `a ruler from ${quote(from)} to ${quote(to)}`,
        'give two numbers, the smaller one first',
      );
    }
  },
  size(pen, s) {
    const w = WIDTH_PX[s.size] ?? WIDTH_PX.m;
    const { high, up } = rowsOfEvents(this, pen, s, w, true);
    const h = high + footOf(this) + (up.below ? up.lanes * LANE_PX + 10 : 0);
    return { w, h, min: [Math.min(760, w), h], max: [s.size === 'm' ? 1720 : w, h] };
  },
  live(pen, s) {
    s.from = +s.from;
    s.to = +s.to;
    const { left, right } = endRooms(this, pen);
    s.foot = footOf(this);
    s.x = (place) => left + ((place - s.from) / (s.to - s.from)) * (s.w - left - right);
    /** 0 to 1: how much of something at a place is seen while the line zooms past it. */
    s.on = (place) => {
      const x = s.x(place);
      return clamp(Math.min(x - left, s.w - right - x) / 20 + 1);
    };
    const { t, p } = this.zoomNow();
    const before = p < 1 ? rowsOfEvents(this, pen, s, s.w, false, t - 1e-6) : null;
    const after = rowsOfEvents(this, pen, s, s.w);
    Object.assign(s, after.up);
    s.y = after.high;
    if (before) {
      s.y = mix(before.high, s.y, smooth(p));
      s.high = mix(before.up.high, s.high, smooth(p));
    }
    // the words are away while their rows change
    s.calm = p < 0.3 ? 1 - p / 0.3 : clamp((p - 0.7) / 0.3);
    const share = smooth(clamp(p * 1.6 - 0.3));
    s.row = (node) => {
      const row = after.up.plan.get(node) ?? NO_ROW;
      const was = before?.up.plan.get(node);
      return was ? rowBetween(was, row, p, share) : row;
    };
  },
  /** The line with its numbers, and all that is on it by now. */
  body(pen, s) {
    let top = s.y - 30;
    for (const kid of this.pieces) {
      const alpha = kid.seen.at(clock.t);
      const isThere = alpha > 0 && kid.homes.length && kid.homes[0].t <= clock.t;
      if (!isThere || (kid.def === span.def && s.below)) continue;
      const { y } = kid.def.rect.call(kid, pen, kid.read(), s);
      top = Math.min(top, mix(s.y, y, Math.min(1, alpha * 4)));
    }
    return [0, top, s.w, s.h - top];
  },
  draw(pen, s) {
    const start = s.x(s.from);
    const end = s.x(s.to);
    pen.line(start, s.y, end, s.y, { stroke: 'muted', width: 'normal' });
    const { before, behind } = unitOnLine(s.unit);
    for (const { list, alpha, last } of marksNow(this, s)) {
      for (const [place, words] of list) {
        const share = alpha * s.on(place);
        if (share <= 0) continue;
        const unit = place === last ? behind : '';
        const number = withUnit(words, before);
        pen.group({ alpha: share }, () => drawNumber(pen, s, Math.round(s.x(place)), number, unit));
      }
    }
    if (s.now === undefined || s.now === null) return;
    const x = s.x(clamp(s.now, s.from, s.to));
    const look = { stroke: lineColour(s), width: 7 };
    pen.line(start, s.y, x, s.y, look);
    pen.line(x, s.y - 44, x, s.y + 14, look);
  },
  reads() {
    return 2;
  },
  find(key) {
    if (Array.isArray(key)) return key.map((k) => this.at(k));
    const all = this.kids.map(partOf).filter(Boolean);
    if (typeof key === 'number') return all[key - 1];
    return all.find((node) => node.text === String(key)) ?? null;
  },
  keys() {
    return this.kids.map((kid) => partOf(kid)?.text).filter(Boolean);
  },
  verbs: {
    ...markVerbs,
    ...rowVerbs,
    to(v, options) {
      const { now } = this.tracks;
      if (now.target() === undefined || now.target() === null) now.first ??= this.now.from;
      return this.goThere({ now: checkedPlace(this, v) }, options);
    },
    put(given, at) {
      const place = checkedPlace(this, at);
      if (given?.isNothing) return nothing;
      const had = this.kids.find((kid) => kid.def === rider.def && kid.kids.includes(given));
      if (had) {
        had.set({ place });
        return given;
      }
      const node = given instanceof Node ? given : text(String(given));
      // a list that grows stays over its place
      if (node.tracks.across?.target()) node.middle ??= -Infinity;
      const carrier = rider({ place });
      if (rig.film?.onStage(this)) {
        this.kid(carrier);
        carrier.ready = Math.max(rig.film.t, this.readyAt);
        carrier.setKids([node]);
      } else {
        carrier.setKids([node]);
        this.kid(carrier);
      }
      return node;
    },
    event(place, words, options) {
      return this.kid(event(checkedPlace(this, place), words ?? '', options));
    },
    span(a, b, words, options) {
      if (Array.isArray(a)) return Node.prototype.span.call(this, a);
      const from = checkedPlace(this, a);
      const to = checkedPlace(this, b);
      if (typeof from === 'number' && typeof to === 'number' && !(to > from)) {
        problem(`a span from ${quote(a)} to ${quote(b)}`, 'give the earlier place first');
        return nothing;
      }
      const counts = typeof words === 'function';
      const node = this.kid(span(from, to, counts ? '' : (words ?? ''), options));
      node.along = this;
      if (counts) node.tracks.text.first = countingWords(node, words);
      // spans are drawn under events
      const isSpan = (kid) => kid.def === span.def;
      const all = [...this.ever];
      const inOrder = [...all.filter(isSpan), ...all.filter((kid) => !isSpan(kid))];
      this.ever.clear();
      for (const kid of inOrder) this.ever.add(kid);
      return node;
    },
    set({ from, to, ...rest }) {
      const props = {
        ...(from !== undefined && { from: placeOf(from) }),
        ...(to !== undefined && { to: placeOf(to) }),
        ...rest,
      };
      if ('now' in props) props.now = checkedPlace(this, props.now);
      return Node.prototype.set.call(this, props);
    },
  },
});

/** One number under the line with its tick, and the unit behind the last one. */
function drawNumber(pen, s, x, words, unit) {
  const y = s.y + 48;
  pen.line(x, s.y, x, s.y + 16, { stroke: 'muted', width: 4, cap: 'flat' });
  const half = pen.measure(words, NUMBER_STYLE) / 2;
  const unitWidth = unit ? pen.measure(unit, NUMBER_STYLE) : 0;
  const at = clamp(x, half, Math.max(half, s.w - half - unitWidth));
  pen.text(words, at, y, { ...NUMBER_STYLE, align: 'center', fill: 'muted' });
  if (unit) pen.text(unit, at + half, y, { ...NUMBER_STYLE, fill: 'muted' });
}
