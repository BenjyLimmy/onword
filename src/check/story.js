// The storyboard: for every sentence what changes for good, what is only pointed at, and how long the picture stands still.
// It is read from the recorded changes, not from pixels.
import { sentences } from '../film/index.js';
import { bare } from '../problems.js';
import { LAST } from '../time/index.js';
import { followersOf, isPassing, isPointing } from './changes.js';
import { watchedSpans } from './flows.js';
import { oncePerFilm } from './once.js';
import { describe, inOrder } from './story-text.js';

/** Seconds of the narrator's speech over a picture in which nothing changes and nothing moves: more is a problem. With estimated times the limit is lower, so that what passes then passes with the voice too. */
export const MOST_STILL_S = { estimated: 6.8, spoken: 8 };
/** A ring or a focus says where to look, so the eye has something new for a moment. */
const POINTED_S = 0.3;
/** What a sentence is about can set out a little before its first word. */
const leadOf = (row) => row.start - LAST.lead - 0.02;

/** Whether the voice has said this line; its times are estimated otherwise. */
export const heard = (film, line) => !!film.times?.(line.who, line.text, line.index);

/** A row for each sentence of the narration. */
function sentenceRows(film) {
  const rows = [];
  for (const line of film.lines) {
    const lastOf = sentences(line.words.map((w) => w.text)); // of each word: the last word of its sentence
    for (let i = 0; i < line.words.length; i = lastOf[i] + 1) {
      const words = line.words.slice(i, lastOf[i] + 1);
      rows.push({
        n: rows.length + 1,
        who: line.who,
        line,
        words,
        text: words.map((w) => w.text).join(' '),
        start: words[0].start,
        end: words.at(-1).end,
        events: [],
      });
    }
  }
  return rows;
}

/** The changes that a viewer sees. sent: whether a link comes only for what is sent over it. */
function visibleChanges(film) {
  if (!film.lines.length) return [];
  const journeys = film.events.filter((e) => e.kind === 'journey' && e.node?.def.overlay);
  const isSent = (e) =>
    e.kind === 'enter' &&
    journeys.some((x) => x.node === e.node && Math.abs(x.t - e.t - e.d) < 0.1);
  return film.events
    .filter((e) => !isPointing(e) && (e.t > 0 || e.d > 0))
    .filter((e) => !(e.value ?? e.flow?.value) || followersOf(film, e).length)
    .map((e) => ({ ...e, sent: isSent(e) }));
}

/** From when on a change that belongs to no word is seen with the sentence of this row. */
function beginOf(film, row) {
  const { line, words } = row;
  const before = film.lines[line.index - 1];
  const begins = leadOf(row);
  if (words[0] !== line.words[0] || !before) return begins;
  const end = film.cues.find((cue) => cue.line === before.index && cue.word === '(end)');
  if (!end) return before.end + 0.05;
  const next = film.pictures.find((p) => p.t >= before.end + 0.05)?.t ?? Infinity;
  return Math.min(end.settled + 0.01, next, begins);
}

/** The sentence a change belongs to: that of its word; what is done between two lines is seen with the next one. */
function rowOf(film, rows, { t, cue }) {
  if (!cue) return rows.findLast((row) => t >= beginOf(film, row)) ?? rows[0];
  const own = rows.filter((row) => row.line.index === cue.line);
  return own.findLast((row) => cue.at >= leadOf(row)) ?? own[0];
}

/** Spans in their order; those that touch are one. */
function joined(spans) {
  const list = [];
  for (const [from, to] of spans.toSorted((a, b) => a[0] - b[0])) {
    const last = list.at(-1);
    if (last && from <= last[1] + 0.02) last[1] = Math.max(last[1], to);
    else list.push([from, to]);
  }
  return list;
}

/** [from, to] of every stretch in which something changes or moves. What sets out before its word counts as long as if it had begun there: the limits were found so. */
const busySpans = (film, events) =>
  joined(
    events
      .filter((e) => e.kind !== 'flow')
      .map(({ t, d, cue }) => [t, t + (d + (cue?.ahead && t < cue.t ? cue.ahead : 0))])
      .concat(watchedSpans(film)),
  );

/** The same, and the moments at which a ring or a focus comes. */
const attendedSpans = (film, busy) =>
  joined([
    ...busy,
    ...[...film.marks, ...film.focuses].map(({ from }) => [from, from + POINTED_S]),
  ]);

/** The seconds of the longest stretch between two times in which nothing changes. */
function longestStill(busy, from, to) {
  let most = 0;
  let at = from;
  for (const [begins, ends] of busy) {
    if (ends < from || begins > to) continue;
    most = Math.max(most, begins - at);
    at = Math.max(at, ends);
  }
  return Math.max(0, most, to - at);
}

/** What a mark or a focus is on, in words. */
export function aimOf(film, { things, from }) {
  if (things.length > 3) return `${things.length} ${things[0].def.name}s`;
  return film.at(from, () => things.map((x) => bare(x, film, from)).join(', '));
}

/** The marks and focuses that are seen during a sentence. */
function pointersOf(film, { start, end }) {
  const marks = film.marks.map((mark) => ({ ...mark, things: [mark.target] }));
  const from = start - LAST.lead - 0.05;
  return [...marks, ...film.focuses].filter(
    (p) => Math.min(p.until, end) - Math.max(p.from, from) > 0.25,
  );
}

/** Adds to a row what happens in its sentence. */
function tellRow(film, row, busy) {
  const { events, start, end } = row;
  const lasting = describe(
    film,
    events.filter((e) => !isPassing(e)),
  );
  const moving = describe(film, events.filter(isPassing));
  const pointers = pointersOf(film, row).sort((a, b) => a.from - b.from);
  const isOld = (pointer) => pointer.from < start - LAST.lead - 0.05;
  const points = pointers.map((p) => `${isOld(p) ? 'still ' : ''}${aimOf(film, p)}`);
  Object.assign(row, {
    still: longestStill(busy, start, end),
    lasting: lasting.map((x) => x.text),
    moving: moving.map((x) => x.text),
    told: inOrder([...lasting, ...moving]),
    running: busy.some(([from, to]) => from < leadOf(row) && to > start + 0.5),
    pointers,
    points: [...new Set(points)],
  });
}

/** How much of a stretch lies in each sentence of the narrator: [row, seconds][]. */
const speechIn = (rows, from, to) =>
  rows
    .map((row) => [row, Math.min(row.end, to) - Math.max(row.start, from)])
    .filter(([row, seconds]) => seconds > 0.05 && row.who === 'narrator');

/**
 * Every stretch between two of these spans in which the narrator speaks. A stretch goes on from one sentence to the next, and over what the learner says.
 * @returns {{ from, to, speech: number, limit: number, over: boolean, rows: object[], words: object[] }[]} speech: the seconds of it that count; words: those said in them
 */
function stretchesBetween(film, rows, spans) {
  const list = [];
  const end = film.duration ?? rows.at(-1)?.end ?? 0;
  let from = 0;
  for (const [begins, ends] of [...spans, [end, end]]) {
    const start = from;
    from = Math.max(from, ends);
    const said = begins > start ? speechIn(rows, start, begins) : [];
    if (!said.length) continue;
    const speech = said.reduce((sum, [, seconds]) => sum + seconds, 0);
    const isSpoken = said.every(([row]) => heard(film, row.line));
    const limit = MOST_STILL_S[isSpoken ? 'spoken' : 'estimated'];
    const inIt = said.filter(([, seconds]) => seconds > 0.4 || said.length === 1);
    list.push({
      from: start,
      to: begins,
      speech,
      limit,
      over: speech > limit + 0.05,
      rows: (inIt.length ? inIt : said.slice(0, 1)).map(([row]) => row),
      words: said
        .flatMap(([row]) => row.words)
        .filter((w) => w.end > start + 0.05 && w.start < begins - 0.05),
    });
  }
  return list;
}

/**
 * The rows of the storyboard, kept with the film.
 * @returns {{ n, who, line, text, start, end, still, lasting: string[], moving: string[], told: string, running: boolean, points: string[], pointers: object[], events: object[] }[]}
 * with `busy`, the stretches in which something moves; `attended`, these and the moments at which a ring or a focus comes; `still`, the stretches of speech between the attended ones; `unchanged`, those between the busy ones, whatever is ringed in them
 */
export const story = oncePerFilm((film) => {
  const rows = sentenceRows(film);
  const events = visibleChanges(film);
  for (const e of events) rowOf(film, rows, e)?.events.push(e);
  const busy = busySpans(film, events);
  for (const row of rows) tellRow(film, row, busy);
  const attended = attendedSpans(film, busy);
  return Object.assign(rows, {
    busy,
    attended,
    still: stretchesBetween(film, rows, attended),
    unchanged: stretchesBetween(film, rows, busy),
  });
});
