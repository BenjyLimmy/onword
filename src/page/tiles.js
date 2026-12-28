// Frames of a film side by side in one picture, each with its time and the sentence spoken then.
import { sentenceFrames, sheetFrames, story, stretches, strips } from '../check/index.js';
import { paint } from '../draw/index.js';
import { lineText } from '../problems.js';

const WIDE = 1920;
const HIGH = 1080;
const MOST = 30; // frames that one look takes in
const GAP_PX = 8;
const INDENT_PX = 6;
/** What stands under a frame: its height, the size of the sentence, and its lines at most. */
const FOOT = { px: 76, size: 17, down: 21, lines: 2 };
/**
 * The sheets in which each sentence is read with its frames, at most 1400 px wide: a wider picture is
 * made smaller where it is looked at. `across` and `down`: the frames of a sentence, `width` of one,
 * `columns` and `rows` of sentences.
 */
const WITH_WORDS = {
  // the middle of the sentence, and below it its end
  words: {
    ...{ across: 1, down: 2, width: 456, columns: 3, rows: 3 },
    foot: { px: 128, size: 20, down: 24, lines: 4 },
  },
  // what happens in it, from left to right
  strips: {
    ...{ across: 5, down: 1, width: 270, columns: 1, rows: 8 },
    foot: { px: 66, size: 19, down: 21, lines: 2 },
  },
  // a stretch that the author names, in two lines from left to right
  stretches: {
    ...{ across: 5, down: 2, width: 270, columns: 1, rows: 4 },
    foot: { px: 87, size: 19, down: 21, lines: 3 },
  },
};
const COLOURS = { ground: '#2b302d', note: '#e9ece8', bad: '#f0a58f', sentence: '#b9c2bb' };

export const canvas = (width, height) =>
  Object.assign(document.createElement('canvas'), { width, height });

export const png = (from) => from.toDataURL('image/png').split(',')[1];

/** What is written under a frame of the contact sheet. */
function noteOf({ cue, end, during, turns, still, note }) {
  if (still) {
    const speech = still.speech ? `, ${still.speech.toFixed(1)} s of it speech` : '';
    return `still for ${still.length.toFixed(1)} s${speech}`;
  }
  if (end) return 'the end';
  if (note) return note;
  if (turns) return 'the picture changes, half way';
  if (!cue) return 'the first frame';
  return `line ${lineText(cue.source)}, at "${cue.word}"${during ? ', on its way' : ''}`;
}

/**
 * The frames of the sheet. In a long film those on their way go first, but for the changes of the
 * picture, then of two close to each other the earlier one.
 */
function chosen(film) {
  let all = sheetFrames(film);
  if (all.length > MOST) all = all.filter((f) => !f.during || f.turns || f.still?.over);
  const stays = (f) => f.still?.over || (f.turns && all.filter((x) => x.turns).length <= MOST / 3);
  const gapAfter = (i) => all[i + 1].t - all[i].t;
  while (all.length > MOST) {
    let closest = 1;
    for (let i = 2; i < all.length - 1; i++) {
      if (!stays(all[i]) && (stays(all[closest]) || gapAfter(i) < gapAfter(closest))) closest = i;
    }
    all.splice(closest, 1);
  }
  return all;
}

/** The contact sheet: the first frame, one per cue, in every sentence without one, in every message, in the long runs and in the long still stretches, no two alike. */
export function sheet(film, { theme } = {}) {
  const frames = chosen(film).map((f) => ({ t: f.t, bad: f.still?.over, note: noteOf(f) }));
  return tiled(film, frames, { theme, columns: 5, width: 384 });
}

function columnsFor(count) {
  if (count < 5) return 2;
  return count < 10 ? 3 : 4;
}

/** The frames at these seconds side by side. */
export function tiles(film, times, theme) {
  const frames = times.map((t) => ({ t, note: '' }));
  return tiled(film, frames, {
    theme,
    columns: columnsFor(times.length),
    width: times.length < 10 ? 640 : 480,
  });
}

/** Seconds with as many digits as tell them apart. */
function inOrder(times) {
  const isClose = new Set(times.map((t) => t.toFixed(1))).size < times.length;
  return times.map((t) => `${t.toFixed(isClose ? 2 : 1)} s`).join(', ');
}

/** The n-th sheet of sentences with their frames; null when there are no more. */
function sheetWithWords(film, all, n, theme, { across, down, width, columns, rows, foot }) {
  const shown = all.slice(n * columns * rows, (n + 1) * columns * rows);
  if (!shown.length) return null;
  const height = Math.round((width * HIGH) / WIDE);
  const wide = across * (width + GAP_PX);
  const high = down * (height + GAP_PX) + foot.px;
  const whole = canvas(
    Math.min(columns, shown.length) * wide + GAP_PX,
    Math.ceil(shown.length / columns) * high + GAP_PX,
  );
  const ctx = groundOf(whole);
  const tile = canvas(width, height);
  const small = tile.getContext('2d', { alpha: false });
  shown.forEach((one, i) => {
    const {
      row,
      rows = [row],
      times,
      window: [left, top, seen] = [0, 0, WIDE],
      fleeting = [],
    } = one;
    const x = GAP_PX + (i % columns) * wide;
    const y = GAP_PX + Math.floor(i / columns) * high;
    times.forEach((t, k) => {
      paint(small, film.frame(t), { theme, scale: width / seen, from: [left, top] });
      const at = [k % across, Math.floor(k / across)];
      ctx.drawImage(tile, x + at[0] * (width + GAP_PX), y + at[1] * (height + GAP_PX));
    });
    const place = { x: x + INDENT_PX, y: y + high - foot.px - GAP_PX / 2 };
    const text = rows.map(({ n, text }) => `${n}  ${text}`).join('   ');
    const where = rows.length ? `line ${lineText(rows[0].line.line)}` : 'nobody speaks';
    const note = [where, inOrder(times), ...fleeting].join('   ');
    const bad = fleeting.length > 0;
    writeFoot(ctx, note, text, { ...place, width: wide - GAP_PX - 2 * INDENT_PX, foot, bad });
  });
  return png(whole);
}

/** Every sentence with the frame in its middle, and below it the one that it leaves. */
export const words = (film, n, theme) =>
  sheetWithWords(
    film,
    sentenceFrames(film).map(({ row, middle, t }) => ({ row, times: [middle, t] })),
    n,
    theme,
    WITH_WORDS.words,
  );

/** Every sentence in which something goes or changes, with frames from before that to after it; first those that have to be read. */
export const movements = (film, n, theme, stretch) =>
  sheetWithWords(film, strips(film, stretch), n, theme, WITH_WORDS.strips);

/** Every stretch of a list with its frames and what is said in it. */
export const passages = (film, n, theme, list) =>
  sheetWithWords(film, stretches(film, list), n, theme, WITH_WORDS.stretches);

/** The empty sheet, ready to be drawn on. */
function groundOf(whole) {
  const ctx = whole.getContext('2d', { alpha: false });
  ctx.fillStyle = COLOURS.ground;
  ctx.fillRect(0, 0, whole.width, whole.height);
  ctx.textBaseline = 'middle';
  return ctx;
}

/**
 * Pictures of one size side by side, each with what stands under it.
 * @param {{ note: string, text: string, bad?: boolean }[]} notes one for each picture
 * @param {{ columns: number, width: number, height: number, foot: object }} how
 * @param {(i: number) => CanvasImageSource} pictureOf
 */
export function laid(notes, { columns, width, height, foot }, pictureOf) {
  const across = width + GAP_PX;
  const down = height + foot.px + GAP_PX;
  const whole = canvas(
    Math.min(columns, notes.length) * across + GAP_PX,
    Math.ceil(notes.length / columns) * down + GAP_PX,
  );
  const ctx = groundOf(whole);
  notes.forEach(({ note, text, bad }, i) => {
    const x = GAP_PX + (i % columns) * across;
    const y = GAP_PX + Math.floor(i / columns) * down;
    ctx.drawImage(pictureOf(i), x, y);
    const place = { x: x + INDENT_PX, y: y + height, width: width - 2 * INDENT_PX, foot };
    writeFoot(ctx, note, text, { ...place, bad });
  });
  return png(whole);
}

function tiled(film, frames, { theme, columns, width }) {
  const rows = film.lines.length && !film.broken ? story(film) : [];
  const scale = width / WIDE;
  const height = Math.round(HIGH * scale);
  const tile = canvas(width, height);
  const small = tile.getContext('2d', { alpha: false });
  const notes = frames.map(({ t, note, bad }) => {
    const row = rows.findLast((r) => r.start - 0.2 <= t && t < r.end + 0.5);
    const digits = t % 0.1 > 0.005 && !note ? 2 : 1;
    return {
      note: `${t.toFixed(digits)} s  ${note}`,
      text: row ? `${row.n}  ${row.text}` : '',
      bad,
    };
  });
  return laid(notes, { columns, width, height, foot: FOOT }, (i) => {
    paint(small, film.frame(frames[i].t), { theme, scale });
    return tile;
  });
}

/** A note and the sentence, under a frame. */
function writeFoot(ctx, note, text, { x, y, width, foot, bad }) {
  ctx.font = "600 18px 'Figtree'";
  ctx.fillStyle = bad ? COLOURS.bad : COLOURS.note;
  ctx.fillText(note, x, y + 15);
  ctx.font = `500 ${foot.size}px 'Figtree'`;
  ctx.fillStyle = COLOURS.sentence;
  const lines = wrapped(ctx, text, width, foot.lines);
  for (const [i, line] of lines.entries()) ctx.fillText(line, x, y + 38 + i * foot.down);
}

/** The text in lines of this width, at most `most` of them. */
function wrapped(ctx, text, width, most) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (ctx.measureText(longer).width <= width) {
      lines[lines.length - 1] = longer;
    } else if (lines.length < most) {
      lines.push(word);
    } else {
      lines[most - 1] += ' ...';
      break;
    }
  }
  return lines;
}
