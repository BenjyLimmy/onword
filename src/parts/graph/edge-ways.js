// The ways of the lines of a graph at the moment it is arranged, and the places of their words.

import { rig } from '../../part/index.js';
import { grown, lengthInside, middle, straight } from '../shared/way-geometry.js';
import { bestSpot, wordsAt } from '../shared/way-words.js';
import { boxesInState, outlinesOf, placeMixer } from './boxes.js';
import { ARRANGE_S } from './edge.js';
import { edgeWay, flipped } from './edge-path.js';
import { OUTER_LINE_PX, OUTER_STEP_PX } from './extent.js';
import { RING_WIDTH } from './ring.js';

/** Two lines between the same two nodes keep so far from the middle. */
const LANE_PX = 24;
/** Into the gap beside a node, for a line that goes round the outside. */
const INTO_GAP_PX = 44;
/** For the place of a line without words. */
const NO_WORDS_PX = 60;

/** Gives every line of this moment its way from now on. `view`: the arrangement at this moment. */
export function routeEdges(view, pen, s) {
  const { boxes, outlines, state } = view;
  const specs = state.edges.map((edge) => specOf(view, edge));
  if (!linesBend(view, s))
    for (const spec of specs) if (spec.kind === 'bend' && !spec.via.length) spec.kind = 'line';
  const up = { of: (node) => boxes.get(node), outline: (node) => outlines.get(node) };
  const lines = specs.map((spec, i) => {
    const { e } = state.edges[i];
    const label = e.tracks.label.target(s.t);
    const words = label ? pen.measure(String(label), { size: 's', weight: 600 }) : 0;
    return { e, spec, way: edgeWay(spec, up), words };
  });
  placeWords(lines, [...outlines.values()]);
  keepShapes(view.g, lines, s.t);
}

/** How a line goes: its `kind`, its two nodes, and what edgeWay() needs for that kind. */
function specOf(view, { ends: [a, b], piece, line }) {
  const { g, plan, state } = view;
  const spec = { a, b, piece, down: plan.down, lane: 0 };
  if (a === b) return { ...spec, kind: 'loop' };
  const isPair = state.edges.some((other) => other.ends[0] === b && other.ends[1] === a);
  if (isPair) spec.lane = goesBack(view, a, b, line) ? LANE_PX : -LANE_PX;
  if (plan.round) return { ...spec, ...ringSpec(view, line) };
  const { rank } = usualLevel(plan);
  const [from, to] = [rank.get(line.a), rank.get(line.b)];
  if (to < from - 1) return { ...spec, kind: 'back', ...outerSpec(view, line, from, to) };
  if (to < from || (isPair && !g.isTree)) return { ...spec, kind: 'line' };
  return {
    ...spec,
    kind: 'bend',
    out: layerEnd(view, from, 1),
    into: layerEnd(view, to, 0),
    via: placesBetween(view, a, b, line),
  };
}

const usualLevel = (plan) => plan.levels[1];

function goesBack({ g, plan }, a, b, line) {
  const { rank } = usualLevel(plan);
  const isBetweenLayers = rank && rank.get(line.a) !== rank.get(line.b);
  return isBetweenLayers ? rank.get(line.b) < rank.get(line.a) : g.order.get(b) < g.order.get(a);
}

/** Where a layer begins (0) or ends (1). */
const layerEnd = ({ k, mixed }, layer, end) =>
  mixed(0, ({ bounds, places }) => bounds[k][layer]?.[end] ?? places[k].values().next().value[0]);

/** From one node to the next on the ring a line goes along it, else straight. */
function ringSpec({ plan, k, state, mixed }, line) {
  const names = [...state.id.values()];
  const order = [...usualLevel(plan).places[k].keys()].filter((name) => names.includes(name));
  const next = order[(order.indexOf(line.a) + 1) % order.length];
  if (next !== line.b || order.length <= 2) return { kind: 'line' };
  const middles = [0, 1].map((axis) => mixed(axis, () => 0));
  const [rx, ry] = middles.map((v, axis) => mixed(axis, (level) => level.radii[k]) - v);
  return { kind: 'arc', ring: [...middles, rx * RING_WIDTH, ry] };
}

function outerSpec(view, line, from, to) {
  const { side, n, beyond } = view.plan.outer.get(line.key);
  const rim = view.mixed(1, (level) => level.rim[side > 0 ? 1 : 0]);
  return {
    side,
    level: rim + side * (OUTER_LINE_PX + OUTER_STEP_PX * n),
    beside: [
      beyond[0] ? layerEnd(view, from, 1) + INTO_GAP_PX : null,
      beyond[1] ? layerEnd(view, to, 0) - INTO_GAP_PX : null,
    ],
  };
}

/** The places of a line in the layers between its nodes: [from, to, across]. None where all are level with both. */
function placesBetween(view, a, b, line) {
  const { plan, k, mixed, boxes } = view;
  const { rank, bounds, via } = usualLevel(plan);
  const places = (via.get(line) ?? [])
    .filter((id) => bounds[k][rank.get(id)])
    .map((id) => {
      const layer = rank.get(id);
      const across = mixed(1, (level) => level.places[k].get(id)[1]);
      return [layerEnd(view, layer, 0), layerEnd(view, layer, 1), across];
    });
  const levels = [a, b].map((node) => middle(boxes.get(node))[plan.down ? 0 : 1]);
  const isStraight = places.every(([, , c]) => levels.every((v) => Math.abs(c - v) < 1));
  return isStraight ? [] : places;
}

/** Whether lines from layer to layer bend, all of them, as one graph has one kind of line: in a tree always; else as soon as one would be steep or touch a node, now or later in this picture. */
function linesBend({ g, plan, state }, s) {
  if (plan.round) return false;
  const key = `${Math.round(s.w)} ${Math.round(s.h)} ${state.opened}`;
  if (plan.bent?.key === key) return plan.bent.isBent;
  const { rank } = usualLevel(plan);
  const isBent = plan.states.some((now, j) => {
    // an opened node makes the rest tighter: that is another arrangement
    if (now.opened !== state.opened) return false;
    const boxes = boxesInState(g, plan, j, placeMixer(plan, s, now));
    const outlines = outlinesOf(now, boxes);
    return now.edges.some(({ ends, line }) => {
      const isPair = now.edges.some((o) => o.line.a === line.b && o.line.b === line.a);
      if (isPair || rank.get(line.b) !== rank.get(line.a) + 1) return false;
      return g.isTree || isSteepOrBlocked(ends, boxes, outlines, plan.down);
    });
  });
  plan.bent = { key, isBent };
  return isBent;
}

function isSteepOrBlocked([a, b], boxes, outlines, down) {
  const way = straight(boxes.get(a), boxes.get(b));
  const [from, to] = [way[0], way.at(-1)];
  const [along, across] = down ? [1, 0] : [0, 1];
  const [first, second] = [a, b].map((node) => (down ? flipped(boxes.get(node)) : boxes.get(node)));
  const isWide = second.x - first.x - first.w > 110;
  const length = to[along] - from[along];
  const isSteep = Math.abs(to[across] - from[across]) > (isWide ? 1.15 : 3) * Math.abs(length);
  if (isSteep || length < (isWide ? 40 : 10)) return true;
  const others = [...outlines].filter(([node]) => node !== a && node !== b);
  return (
    lengthInside(
      way,
      others.map(([, box]) => grown(box, 10)),
    ) > 0
  );
}

/** Gives each line the `spot` of its words. The second time with the words of all the others in place. */
function placeWords(lines, solid) {
  const taken = [];
  for (let round = 0; round < 2; round++)
    lines.forEach(({ e, spec, way, words }, i) => {
      if (spec.kind === 'loop') {
        spec.spot = spotOutsideLoop(way, words, e.carries);
        return;
      }
      spec.spot = bestSpot(way, words || NO_WORDS_PX, {
        solid: [...solid, ...taken.filter((box, j) => box && j !== i)],
        ways: lines.filter((_, j) => j !== i).map((line) => line.way),
        carries: e.carries,
        side: spec.lane > 0 ? -1 : 1,
      });
      taken[i] = words ? wordsAt(way, spec.spot, words, e.carries) : null;
    });
}

function spotOutsideLoop(way, words, carries) {
  const right = { f: 0.5, side: 1 };
  const spots = [right, { f: 0.5, side: -1 }];
  const isOutside = (spot) =>
    !lengthInside(way, [wordsAt(way, spot, words || NO_WORDS_PX, carries)]);
  return spots.find(isOutside) ?? right;
}

/** Notes the shapes the lines have from t on. A line that is on the stage already bends from the old one into the new. */
function keepShapes(g, lines, t) {
  const { film } = rig;
  const isOnStage =
    !film.still && t > 0 && g.homes.some((h) => h.t < t - 1e-4) && g.seen.at(t - 1e-4) > 0.02;
  for (const { e, spec } of lines) {
    if (e.film !== film) {
      e.film = film;
      e.ways = [];
    }
    const hadShape = e.ways.some((shape) => shape.t < t - 1e-6);
    const shape = { t, d: isOnStage && hadShape ? ARRANGE_S : 0, to: spec };
    e.ways = [...e.ways.filter((old) => Math.abs(old.t - t) >= 1e-6), shape].sort(
      (a, b) => a.t - b.t,
    );
  }
}
