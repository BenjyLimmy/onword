// Which row every event and every span of a ruler is in.
import { natural } from '../../layout/index.js';
import { clamp, problem, rig } from '../../part/index.js';
import { clock, setClock } from '../../time/index.js';
import { event } from './event.js';
import { levelsOf } from './event-levels.js';
import { endRooms, LANE_PX, ROW_PX, STEM_PX, WORDS_STYLE } from './measures.js';
import { rider } from './rider.js';
import { span } from './span.js';
import { lanesOf, shiftBetween } from './span-lanes.js';

/** At so many moments of the film a place that moves is looked at. */
const LOOKS = 60;

/** The two ends of a span, or twice the place of an event. */
const endsOf = ({ def, tracks }) =>
  def === span.def ? [tracks.from, tracks.to] : [tracks.place, tracks.place];

const kidsOf = (ruler, def) => [...ruler.ever].filter((kid) => kid.def === def);

/**
 * The rows at one range of the ruler. `xOf` takes a place
 * to px; `tall` is the highest part that rides on it.
 */
function planRows(ruler, pen, { w, left, right, xOf, tall, hasRiders, solving }) {
  const roads = placesThroughFilm(ruler);
  const wordsOf = (node) => pen.measure(node.text, WORDS_STYLE);
  const edge = (place) => clamp(xOf(place), left, w - right);
  const startOf = (node) => roads.get(node)[0][0];
  const spans = kidsOf(ruler, span.def)
    .sort((a, b) => startOf(a) - startOf(b) || a.id - b.id)
    .map((node) => ({
      node,
      words: wordsOf(node),
      ends: roads.get(node).map(([from, to]) => [edge(from), edge(to)]),
    }));
  const { plan, count: lanes, clash } = lanesOf(spans, w);
  if (lanes > 3 && solving) {
    problem(
      `${ruler.title} needs ${lanes} rows for its spans: "${clash[0].text}" and "${clash[1].text}" lie over the same stretch`,
      'let one end where the next begins, or show them one after the other',
      ruler.site,
    );
  }

  const events = kidsOf(ruler, event.def).map((node) => ({
    node,
    xs: roads.get(node).map(([place]) => xOf(place)),
    w: wordsOf(node),
  }));
  const levels = levelsOf(events, w);
  const stems = events.flatMap(({ xs }) => xs);
  // the words of spans under the line meet no stem
  if (!hasRiders) {
    for (const row of plan.values()) {
      if (row.room) row.shift = shiftBetween(stems, row.room);
    }
  }
  events.forEach(({ node, w: words }, i) => {
    plan.set(node, { ...levels[i], w: words });
  });

  const lanesAbove = hasRiders ? 0 : lanes * LANE_PX;
  const high = Math.max(STEM_PX, tall ? tall + 40 : 0, hasRiders ? 0 : lanesAbove + 10);
  const eventRows = Math.max(0, ...levels.map(({ level }) => level + 1));
  return {
    high: events.length ? high + eventRows * ROW_PX + 4 : Math.max(tall + 24, lanesAbove, 44),
    up: { plan, below: hasRiders, tall, lanes, high },
  };
}

export const rowVerbs = {};

/**
 * Where every event and span is through the film: one pair
 * of places for what stands still, else one for each moment.
 */
function placesThroughFilm(ruler) {
  const { film } = rig;
  const things = [...ruler.ever].filter((kid) => kid.def !== rider.def);
  if (ruler.road?.film === film && ruler.road.n === things.length) return ruler.road.at;
  const isMoving = (node) => endsOf(node).some((track) => track.live || track.keys.length);
  const { t, settled } = clock;
  const at = new Map();
  for (const node of things) {
    if (!isMoving(node)) {
      at.set(node, [endsOf(node).map((track) => track.first)]);
      continue;
    }
    const placesAt = (_, i) => {
      setClock((film.duration * i) / (LOOKS - 1));
      return endsOf(node).map((track) => track.at(clock.t));
    };
    at.set(node, Array.from({ length: LOOKS }, placesAt));
    setClock(t, settled);
  }
  ruler.road = { film, n: things.length, at };
  return at;
}

/** Which row everything is in, with room for all that comes later in the film. */
export function rowsOfEvents(ruler, pen, s, w, solving, t = s.t) {
  const riders = kidsOf(ruler, rider.def);
  const from = ruler.tracks.from.target(t);
  const to = ruler.tracks.to.target(t);
  const { left, right } = endRooms(ruler, pen);
  const xOf = (place) => left + ((place - from) / (to - from)) * (w - left - right);
  const heightOf = (node) => (solving ? natural(node, s.t) : node.naturalSize)?.h ?? 0;
  const tall = Math.max(0, ...riders.map(heightOf));
  if (solving && riders.length) setClock(s.t, true); // measuring moved it
  const kids = [...ruler.ever];
  const texts = kids.map((kid) => kid.text);
  const key = [Math.round(w), from, to, tall, kids.length, ...texts].join('|');
  ruler.plans ??= new Map();
  if (!ruler.plans.has(key)) {
    const view = { w, left, right, xOf, tall, hasRiders: riders.length > 0, solving };
    ruler.plans.set(key, planRows(ruler, pen, view));
  }
  return ruler.plans.get(key);
}
