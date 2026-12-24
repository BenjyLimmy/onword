// Verbs of every shape that move, fill, copy or combine it.
import { all, amount, clamp, problem, rig } from '../../part/index.js';
import { nothing } from '../../problems.js';
import { reachOf, takeIn } from './board.js';
import { boundsOf, centreOf, isPoint, poseAlong, RADIANS_PER_DEGREE, rotate } from './points.js';
import { side } from './side.js';

/** Between two copies that go out one after the other, in shares of the time one takes. */
const COPY_GAP = 0.75;
const OWN_TO_EACH = ['steps', 'go', 'label', 'out', 'at', 'size'];

/**
 * Where the middle of a shape comes when it is moved to
 * a place, or with its lower left corner to `corner`.
 */
function goalOf(shape, x, y) {
  if (!x?.corner) {
    if (x?.geometry || x?.isMany) return centreOf(x);
    return Array.isArray(x) ? x : [x, y];
  }
  const { rings } = shape.def.outline.call(shape, shape.read());
  const { a } = shape.end();
  const { x0, y0 } = boundsOf(rings.flat().map((point) => rotate(point, a)));
  return [x.corner[0] - x0, x.corner[1] - y0];
}

/** How a shape stands from the start at a pose { x, y, a }. */
export function standAt(shape, pose) {
  shape.tracks.steps.first = [{ from: pose, da: 0, by: [0, 0] }];
  shape.tracks.go.first = 1;
}

/** A second shape on the same board, with the same props and the words in its middle. */
function twinOf(shape, from) {
  const pose = from.end();
  const names = shape.names.filter((name) => !OWN_TO_EACH.includes(name));
  const props = Object.fromEntries(names.map((name) => [name, shape.tracks[name].target()]));
  const twin = shape.def.makeSame({ ...props, as: undefined, at: [pose.x, pose.y] });
  twin.tracks.as.first = shape.tracks.as.target();
  if (pose.a) standAt(twin, pose);
  takeIn(shape.board, twin);
  // what it is comes along; what its sides are called is said once
  const isName = ({ def, tracks, seen }) =>
    def === side.def &&
    tracks.key.target() === 'center' &&
    amount(tracks.text.target()) &&
    seen.target();
  for (const words of shape.kids.filter(isName)) {
    const { tracks } = twin.sideNode('center');
    for (const name of ['text', 'big', 'as', 'drawn']) {
      tracks[name].first = words.tracks[name].target();
    }
  }
  return twin;
}

/** On the stage a copy is there at once, unseen under the shape it comes out of. */
function comeOutOf(shape, twin) {
  const { film } = rig;
  if (!film?.onStage(shape)) return;
  twin.atOnce = true;
  twin.tracks.fill.first = shape.tracks.fill.target();
  film.add(twin);
}

/** The nth copy goes n times as far as the first. */
function sendOff(twin, { turn, round, by }, times) {
  if (turn) twin.turn(turn * times, { round });
  if (by) twin.move(by[0] * times, by[1] * times);
}

/** Its own place and looks; the words go to the first copy only. */
function dress(twin, wishes, isFirst) {
  const { turn, round, by, at, corner, label, ...looks } = wishes;
  if (corner) {
    twin.moveTo({ corner });
  } else if (at) {
    twin.moveTo(...centreOf(at));
  }
  if (isFirst && label !== undefined) twin.label(label);
  if (Object.keys(looks).length) twin.set(looks);
}

export const moveVerbs = {
  move(dx, dy = 0) {
    if (Array.isArray(dx)) return this.move(...dx);
    if (![dx, dy].every(Number.isFinite)) {
      problem(
        `${this.title}.move() needs two numbers`,
        'move(3, 0) is three units to the right, move(0, 1) one up',
      );
      return this;
    }
    return this.step(0, null, [dx, dy]);
  },
  moveTo(x, y) {
    const now = this.end();
    const goal = goalOf(this, x, y);
    if (!isPoint(goal)) {
      problem(
        `${this.title}.moveTo() needs a place`,
        'moveTo(3, 0) is where its middle goes, moveTo({ corner: [0, 0] }) its lower left corner',
      );
      return this;
    }
    return this.step(0, null, [goal[0] - now.x, goal[1] - now.y]);
  },
  /** Degrees, against the clock, round its own middle or another place. */
  turn(degrees, { round } = {}) {
    if (!Number.isFinite(degrees)) {
      problem(
        `${this.title}.turn() needs degrees`,
        'turn(90) is a quarter turn to the left, turn(-90) to the right',
      );
      return this;
    }
    const centre = round === undefined ? null : centreOf(round);
    return this.step(degrees * RADIANS_PER_DEGREE, centre, [0, 0]);
  },
  /** One move: by the angle `da` round a point and by [x, y]. Two at the same word become one. */
  step(da, round, by) {
    const { film } = rig;
    const { steps, go } = this.tracks;
    const done = steps.target();
    const from = this.end();
    const last = done.at(-1);
    const t = film ? Math.max(film.t, this.readyAt) : 0;
    if (!film?.onStage(this)) {
      const to = poseAlong({ from, da, round, by }, 1);
      this.change('steps', [{ from: to, da: 0, by: [0, 0] }]);
      this.change('go', 1);
      return this;
    }
    const joins = last && last.t === t;
    const next = joins
      ? {
          ...last,
          da: last.da + da,
          round: round ?? last.round,
          by: [last.by[0] + by[0], last.by[1] + by[1]],
        }
      : { from, da, round, by, t };
    const reach = reachOf(this.board);
    const arm = round ? Math.hypot(from.x - round[0], from.y - round[1]) : 0.3 * reach;
    const far = Math.hypot(...next.by) + Math.abs(next.da) * arm;
    const need = clamp(0.9 + (1.4 * far) / reach, 0.9, 2);
    this.change('steps', [...(joins ? done.slice(0, -1) : done), next], { t });
    if (joins && go.keys.at(-1).t === t) go.keys.pop();
    this.change('go', done.length + (joins ? 0 : 1), {
      t,
      d: film.still ? 0 : clamp(film.long(t), need, need * 1.4),
    });
    this.movedAt = [...(this.movedAt ?? []), t];
    film.note(this, t, go.keys.at(-1).d, 'arrange');
    return this;
  },
  fill(x = 1) {
    return this.set({ fill: x });
  },
  clear() {
    return this.set({ fill: 0 });
  },

  /**
   * A second one, which comes out of this one; copy(3, { turn:
   * 90, round: c }) makes three, each a quarter turn further.
   */
  copy(n = 1, options = {}) {
    const [count, wishes] = typeof n === 'object' ? [1, n] : [n, options];
    const { film } = rig;
    const start = film?.t;
    // several go out one after the other, each from where the last one has come to
    const walks = film?.onStage(this) && count > 1 && (wishes.turn || wishes.by);
    const pace = walks ? clamp(film.long(start) / (COPY_GAP * (count - 1) + 1), 0.8, 1.3) : 0;
    const made = [];
    for (let i = 1; i <= count; i++) {
      const twin = twinOf(this, walks ? (made.at(-1) ?? this) : this);
      if (walks) film.t = start + COPY_GAP * pace * (i - 1);
      comeOutOf(this, twin);
      sendOff(twin, wishes, walks ? 1 : i);
      if (walks) {
        twin.tracks.go.keys.at(-1).d = pace;
        film.events.at(-1).d = pace;
      }
      dress(twin, wishes, i === 1);
      made.push(twin);
      if (walks) film.t = start;
    }
    return count === 1 ? made[0] : all(...made);
  },
  /** What of it lies outside the other one. A new shape: add() shows it. */
  minus(other, options = {}) {
    return this.piece('minus', other, options);
  },
  /** What the two have in common. */
  and(other, options = {}) {
    return this.piece('and', other, options);
  },
  piece(how, other, options) {
    if (!other?.geometry) {
      problem(`${this.title}.${how}() needs another shape`, `square.${how}(circle)`);
      return nothing;
    }
    const { board } = this;
    const region = takeIn(board, board.def.region({ of: this, other, how, fill: 1, ...options }));
    if (options.as === undefined) region.tracks.as.first = this.tracks.as.target();
    return region;
  },
  /** Back to where and what it was when it was first shown. */
  reset() {
    const { steps, at } = this.tracks;
    const was = steps.target(this.shown);
    const [x, y] = at.target();
    const first = was.length ? poseAlong(was.at(-1), 1) : { x, y, a: 0 };
    const now = this.end();
    if (Math.hypot(first.x - now.x, first.y - now.y) + Math.abs(first.a - now.a) > 1e-9) {
      this.step(first.a - now.a, null, [first.x - now.x, first.y - now.y]);
    }
    for (const name of this.names) {
      if (!['steps', 'go', 'forms', 'run'].includes(name)) {
        this.change(name, this.tracks[name].target(this.shown), { known: true });
      }
    }
    return this;
  },
};
