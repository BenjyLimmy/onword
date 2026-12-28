// The part `custom`: a drawing of the film's own, for the one picture no part can show.
import { oneAfterTheOther, STAGE } from '../../draw/index.js';
import { FRAME as FITS } from '../../layout/index.js';
import {
  checkSeconds,
  clamp,
  heardAt,
  known,
  knownSound,
  LAST,
  linear,
  Node,
  part,
  problem,
  rig,
  soundedAs,
} from '../../part/index.js';
import { lineOf, quote, site } from '../../problems.js';
import { NAME } from '../../project.js';
import { secondsFor, soundsFor, stepsAndOptions, timesOf } from '../shared/steps.js';
import { drawPicture, givesWidth, INNER, TOOLS } from './author-pen.js';
import {
  atHalf,
  bothSides,
  fadeWhatDiffers,
  firstOf,
  followedBy,
  JUMP_S,
  jumpNow,
  knownStart,
  tellMovedParts,
  turnsNow,
} from './jump.js';
import { namedPlace, tellEmptyPlaces } from './named-places.js';
import { watched } from './reads.js';
import { fitting, isFollowed, ledBy, onlyTurns, statesOf, turnIn, withoutLed } from './states.js';

/** Names of `s` that get their values from here: a state with one of them would never be seen. The documents list them from here, and a test finds each that is missing. */
export const OWN_NAMES =
  't w h k px as hue tone ink out wentOut off quiet state label size called kids enter outline of'.split(
    ' ',
  );

export const TO_TAKES = ['d', 'even', 'sound'];
/** What a state cannot be called: behind a change, .to() would read it as an option. */
export const TAKEN_NAMES = [...OWN_NAMES, ...TO_TAKES];

/**
 * Whether a drawing shows nothing at this moment, so that it only
 * keeps a place free: its pen writes down whether it is used.
 */
function drawsNothing(pic, { draw, w, h }) {
  let isUsed = false;
  const drawer =
    (_, name) =>
    (...given) => {
      if (name === 'measure') return rig.film.pen().measure(...given);
      const isPale = given.some((x) => x?.alpha !== undefined && clamp(x.alpha) < 0.02);
      const inner = INNER[name];
      if (!isPale && inner) given[inner](pen);
      if (!isPale && !inner) isUsed = true;
      return givesWidth(name) ? 0 : pen;
    };
  const pen = new Proxy({}, { get: drawer });
  const of = (part) => rig.film.local(part, pic);
  try {
    draw.call(pic, pen, { ...pic.read(), w, h, of }, TOOLS);
  } catch {
    return false;
  }
  return !isUsed;
}

/** What is drawn instead when the size or the drawing is missing. */
function mended({ w, h, draw }) {
  const hasDraw = typeof draw === 'function';
  if (hasDraw && w > 0 && h > 0) return { w, h, draw };
  problem(
    `custom() needs ${hasDraw ? 'w and h, in px' : 'draw(pen, s)'}`,
    "write custom({ w: 300, h: 200, draw(pen, s) { pen.circle(150, 100, 80, { stroke: 'ink' }); } })",
  );
  return { w: w > 0 ? w : 300, h: h > 0 ? h : 200, draw() {} };
}

/** The states that .to() was given, and the options behind them. */
function statesAndHow(pic, given) {
  const isState = (last) => !Object.keys(last).some((name) => TO_TAKES.includes(name));
  const { steps, options } = stepsAndOptions(given, isState);
  if (!options) return { steps };
  const { d, even, sound } = known(options, TO_TAKES, `${pic.title}.to()`);
  return {
    steps,
    seconds: secondsFor(d, steps),
    ease: even ? linear : undefined,
    sounds: soundsFor(sound, steps),
  };
}

/** All that one step changes: numbers glide, words turn over, and what every part has changes as it always does. */
function changeTogether(pic, next, { glide, turn, isGiven, sound }) {
  const all = Object.entries(next);
  const turning = all.filter(([name]) => pic.kinds[name] === 'step');
  tellMovedParts(pic, Object.fromEntries(turning));
  for (const [name, value] of turning) pic.change(name, value, turn);
  for (const [name, value] of all) {
    if (pic.kinds[name] === 'step') continue;
    if (!pic.def.states.includes(name)) {
      soundedAs(sound, () => pic.set({ [name]: value }));
      continue;
    }
    pic.change(name, value, glide);
    const last = pic.tracks[name].keys.at(-1);
    if (last && !isGiven) last.isAsLongAsWords = true;
  }
}

const isWholePicture = ({ w, h }) => w >= STAGE.w && h >= STAGE.h;

/** Its named places, without the parts that stand at them. */
const placesOf = (pic) => pic.kids.filter((kid) => kid.def === namedPlace.def);

/** The part for one drawing: `states` are its props, `follows` the value() that one of them is, `places` its named places. */
const makePart = (picture, { name, states, follows, places, ends }) =>
  part('custom', {
    ends,
    holds: true,
    sizes: false,
    sizesWhy: 'w and h say how large it is',
    states: Object.keys(states),
    drawnBy: String(picture.draw), // two of the same helper have the same text

    scene: isWholePicture(picture) && { w: picture.w, h: picture.h },
    takes: ['w', 'h', 'name', 'state', 'steps', 'places', 'ends', 'draw'],
    main: name ? 'called' : undefined,
    hidden: ['called'],
    ownGhost: true,
    props: { ...states, called: ['fixed', name] },
    size: () => ({ w: picture.w, h: picture.h }),
    arrange: () => [],
    empty() {
      return !this.kids.length && drawsNothing(this, picture);
    },
    settle(film, setClock) {
      for (const node of film.nodes) {
        if (node.def === this && node.homes.length) tellEmptyPlaces(film, setClock, node, picture);
      }
    },
    make() {
      // how many times closer the camera is, read when it is drawn; a state with that name goes first
      if (!states.zoom) {
        const get = () => rig.film?.nearness?.(this) ?? 1;
        Object.defineProperty(this.s, 'zoom', { get, enumerable: true });
      }
      const named = Object.entries(places).map(([label, given]) => {
        const at = typeof given === 'function' ? (s) => given(watched(this, s)) : given;
        return namedPlace(label, { where: { at } });
      });
      this.setKids(named);
    },
    keys() {
      return placesOf(this).map((kid) => kid.now.label);
    },
    find(key) {
      const all = placesOf(this);
      return all.find((kid) => kid.now.label === key) ?? all[key - 1];
    },
    draw(pen, s) {
      const { list } = pen;
      const before = list.length;
      drawPicture(this, picture, pen, s);
      const jump = jumpNow(this);
      const sides = [...turnsNow(this, jump), ...(jump ? [jump] : [])]
        .map((one) => bothSides(this, one, s))
        .toSorted((a, b) => a.share - b.share);
      for (const { drawOther, share } of sides) {
        const now = list.splice(before);
        drawOther((other) => drawPicture(this, picture, pen, other));
        list.push(...fadeWhatDiffers(now, list.splice(before), share));
      }
      oneAfterTheOther(list.slice(before));
    },
    objects: { to: Infinity, jump: 2 }, // states
    verbs: {
      /** Another state at once: what is different in it fades over, and nothing goes there. What the author writes next begins when that is over. */
      jump(patch, options) {
        const { film } = rig;
        const takes = ['d', 'from', 'sound'];
        const { d: given, from, sound } = known(options, takes, `${this.title}.jump()`);
        const own = fitting(this, patch);
        const next = knownStart(from, this) === 'start' ? { ...firstOf(this), ...own } : own;
        const d = checkSeconds(given, '.jump(state', 'state') ? (given ?? JUMP_S) : JUMP_S;
        const led = ledBy(this, follows, next);
        if (!film?.onStage(this) || film.still) {
          for (const [name, value] of led) follows[name].set(value);
          return this.set(withoutLed(this, follows, next));
        }
        tellMovedParts(this, next);
        const t = Math.max(film.t, this.readyAt);
        // a value that it follows goes over with it: named here, or set beside this in the same function
        const leap = { at: film.t, t, d, moved: new Set() };
        for (const value of followedBy(this)) value.leapWith(leap);
        for (const [name, value] of led) follows[name].leapTo(value);
        const rest = withoutLed(this, follows, next);
        const names = Object.keys(rest).filter((name) => states[name]);
        soundedAs(knownSound(sound), () => {
          for (const [name, value] of Object.entries(rest)) {
            if (states[name]) this.change(name, value, { t, d, ease: atHalf });
            else this.set({ [name]: value });
          }
        });
        if (!names.length) film.note(this, t, d, 'change');
        const jump = { t, d, names, from, values: leap.moved, line: lineOf(site()) };
        this.jumps = [...(this.jumps ?? []), jump];
        this.ready = Math.max(this.ready, t + d);
        return this;
      },
      set(props) {
        return Node.prototype.set.call(this, fitting(this, props));
      },
      /** One state, or several one after the other, while the words about them are said or in `d` seconds, a list of them for each state; at an `even` pace, and heard with this `sound`, or a list of them for each state. */
      to(...given) {
        const { film } = rig;
        const { steps: all, seconds, ease, sounds = [] } = statesAndHow(this, given);
        const steps = all.map((next) => fitting(this, next));
        if (!film?.onStage(this) || film.still) {
          film?.noteIfUnseen(this, seconds);
          for (const next of steps) this.set(next);
          return this;
        }
        const t = Math.max(film.t, this.readyAt);
        const isOne = steps.length === 1;
        // a word that turns over alone does it at once, and waits for no other words
        const free = () => (isOne && onlyTurns(this, steps[0]) ? LAST.turn : film.untilNext(t));
        const times = timesOf(steps.length, t, seconds, free);
        const isGiven = seconds !== undefined;
        steps.forEach((next, i) => {
          const { from, d } = times[i];
          const sound = sounds[i];
          const turn = turnIn(times[i], onlyTurns(this, next), isOne && isGiven);
          changeTogether(this, next, { glide: { t: from, d, ease }, turn, isGiven, sound });
          for (const at of heardAt(sound, from, d)) film.namedSound(sound, at);
        });
        return this;
      },
    },
  });

/** The values with which a drawing is ended, of states that it has. */
function knownEnds(ends, states) {
  const wrong = Object.keys(ends).find((name) => !states[name]);
  if (wrong !== undefined) {
    const names = Object.keys(states);
    problem(
      `custom() has no state ${quote(wrong)} that could end it`,
      names.length
        ? `write in ends one of its states with the value at which it is over: ends: { ${names[0]}: 0 }`
        : 'give it a state first: state: { alive: 1 }, ends: { alive: 0 }',
    );
  }
  return ends;
}

const DOC = `custom({ w, h, name, state, steps, places, ends, draw(pen, s, { ease, mix }) }): a drawing of the film's own. name: for messages.
w, h: up to ${FITS.w} x ${FITS.h} px at full size. ${STAGE.w} x ${STAGE.h} is the whole picture: show(road, web) puts web on the road. Shapes may run off the screen, words may not.
state: numbers, or lists of them, glide: .to({ angle: 2, high: 1 }) together, softly; .to({ apart: 1 }, { turn: 1 }) in turn, in the time there is, { d: 3 } for all or { d: [0.4, 2] } for each. .to(a).to(b) begins both at once. A value() or a function is followed. Taken names: see below.
Words, { is: 'READY' }, and numbers named in steps: ['tries'] turn over: the old fades, the new comes.
.jump({ sent: 0 }): the same case again: what differs fades over in 0.9 s, or in { d }; a .to() behind it waits. The rest stays; { from: 'start' }: as it was at first.
ends: { on: 0 }: there it is over, as with .out(): what was just sent strikes it, traffic to it stops.
s: the state now; s.t: the second of the film; s.of(web): { x, y, w, h } of a real part in px of the drawing, also while it moves. pen.part(web) draws it here.
places: { radius: (s) => [x, y, w, h], tip: [x, y], wheel: { x, y, r } }: pic.at('radius') can be marked, braced, linked; the mark of a circle is a ring. pic.at('tip').put(web) stands a real part there; it goes where the place goes, in its usual size, or as small as [x, y, w, h].
ease(x, a, b): 0 before a, 1 after b, softly between. mix(a, b, u): u = 0 is a, 1 is b. pen: see below.`;

export const custom = ({
  w,
  h,
  name,
  state = {},
  steps = [],
  places = {},
  ends = {},
  draw,
  ...options
} = {}) => {
  const picture = mended({ w, h, draw });
  const taken = Object.keys(state).find((key) => TAKEN_NAMES.includes(key));
  if (taken) {
    const isOption = TO_TAKES.includes(taken);
    problem(
      `the state "${taken}" of a custom() has a name that ${isOption ? '.to() takes as an option' : `${NAME} fills in itself`}`,
      `call it something else; taken are ${TAKEN_NAMES.join(', ')}`,
    );
  }
  const entries = Object.entries(state);
  const states = statesOf(state, [steps].flat(), name ? `custom ${quote(name)}` : 'custom()');
  const followed = Object.fromEntries(entries.filter(([, value]) => isFollowed(value)));
  const follows = Object.fromEntries(entries.filter(([, value]) => value?.isValue));
  return makePart(picture, { name, states, follows, places, ends: knownEnds(ends, states) })({
    ...followed,
    ...options,
  });
};
custom.def = {
  name: 'custom',
  doc: DOC,
  example: `const pic = custom({ w: 640, h: 420, name: 'the circle', state: { cut: 0, turn: 0 }, places: { radius: [300, 190, 200, 20] }, draw(pen, s, { ease }) {
  pen.circle(300, 200, 190, { fill: 'surface', stroke: 'ink' });
  pen.line(300, 200, 490, 200, { stroke: 'red', width: 'bold', upTo: s.cut });
  pen.write('r', 395, 240, { fill: 'red.ink', alpha: ease(s.cut, 0.5, 1) });
} });
show(pic);
say\`Out from the middle \${() => pic.to({ cut: 1 })}goes the radius. \${() => pic.mark('radius')}Remember this line.\`;`,
};
