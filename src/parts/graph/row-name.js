// The part row name: the name in front of a row of nodes.

import { clamp, mix, part, smooth } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { middle } from '../shared/way-geometry.js';
import { rowNamed } from './lookup.js';

export const ROW_NAME_STYLE = { size: 's', weight: 600 };
const HEIGHT_PX = 52;
/** Two names before one row stand so far apart at most. */
const PUSH_PX = 24;
const MOVE_S = 0.8;

/** The name of a row of nodes, in a column of its own before all of them (over them when the graph runs down). */
export const rowName = part('row name', {
  args: ['text'],
  main: 'text',
  ownLabel: true,
  enters: 0.3,
  sizes: false,
  hidden: ['label'],
  props: { text: 'text' },
  rect(pen, s, up) {
    const { graph } = this;
    const w = pen.measure(s.text, ROW_NAME_STYLE);
    const down = graph.now.direction === 'down';
    const place = placeNow(this, up, down);
    this.there = place?.a ?? 0;
    const edge = graph.edge ?? 0;
    if (down) return { x: (place?.at ?? 0) - w / 2, y: edge, w, h: HEIGHT_PX };
    const y = (place?.at ?? 0) + (place ? pushOff(this, up, place.at) : 0);
    return { x: edge, y: y - HEIGHT_PX / 2, w, h: HEIGHT_PX };
  },
  draw(pen, s) {
    pen.group({ alpha: clamp(this.there) }, () =>
      pen.text(s.text, 0, HEIGHT_PX / 2, { ...ROW_NAME_STYLE, fill: s.hue ? s.ink : 'muted' }),
    );
  },
});

export const isRowName = (kid) => kid.def === rowName.def;

/** The middle of the row a name stands for, and how much of the node in it is there; on its way from one row to another in between. */
function placeNow({ graph, hooks }, up, down) {
  const placeOf = (hook) => {
    const node = hook && rowNamed(graph, hook.key);
    const box = node && up.of(node);
    return box ? { at: middle(box)[down ? 0 : 1], a: box.a } : null;
  };
  const i = hooks.findLastIndex((hook) => hook.t <= clock.t + 1e-6);
  const now = placeOf(hooks[i]);
  const before = i > 0 && placeOf(hooks[i - 1]);
  const p = smooth(clamp((clock.t - hooks[i].t) / MOVE_S));
  if (!now || !before || p >= 1) return now;
  return { at: mix(before.at, now.at, p), a: Math.max(now.a, before.a) };
}

/** Two names before one row stand one under the other. */
function pushOff(name, up, at) {
  const names = name.graph.kids.filter(isRowName);
  const own = names.indexOf(name);
  const push = names.reduce((sum, other, i) => {
    const place = other === name ? null : placeNow(other, up, false);
    if (!place) return sum;
    const isShown = clock.t < other.home?.t ? 0 : other.seen.at(clock.t);
    const nearness = clamp(2 - Math.abs(place.at - at) / 30);
    return sum + nearness * place.a * isShown * (i < own ? 1 : -1);
  }, 0);
  return PUSH_PX * clamp(push, -names.length, names.length);
}
