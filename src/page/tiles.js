// Frames of a film side by side in one picture, each with its time and the sentence spoken then.
import { sentenceFrames, sheetFrames, story } from '../check/index.js';
import { paint } from '../draw/index.js';
import { lineText } from '../problems.js';

const WIDE = 1920;
const HIGH = 1080;
const MOST = 30; // frames that one look takes in
const GAP_PX = 8;
const INDENT_PX = 6;
/** What stands under a frame: its height, the size of the sentence, and its lines at most. */
const FOOT = { px: 76, size: 17, down: 21, lines: 2 };
/** The same where the sentence is read with the frame, whole. */
const FOOT_TO_READ = { px: 128, size: 20, down: 24, lines: 4 };
const SENTENCES = 20; // to a sheet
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

/** Every sentence with the frame that it leaves, one sheet of them; null when there are no more. */
export function words(film, n, theme) {
  const frames = sentenceFrames(film)
    .slice(n * SENTENCES, (n + 1) * SENTENCES)
    .map(({ t, row }) => ({ t, row, note: `line ${row.line.line}` }));
  if (!frames.length) return null;
  return tiled(film, frames, { theme, columns: 4, width: 480, foot: FOOT_TO_READ });
}

function tiled(film, frames, { theme, columns, width, foot = FOOT }) {
  const rows = film.lines.length && !film.broken ? story(film) : [];
  const scale = width / WIDE;
  const height = Math.round(HIGH * scale);
  const across = width + GAP_PX;
  const down = height + foot.px + GAP_PX;
  const tile = canvas(width, height);
  const small = tile.getContext('2d', { alpha: false });
  const whole = canvas(
    Math.min(columns, frames.length) * across + GAP_PX,
    Math.ceil(frames.length / columns) * down + GAP_PX,
  );
  const ctx = whole.getContext('2d', { alpha: false });
  ctx.fillStyle = COLOURS.ground;
  ctx.fillRect(0, 0, whole.width, whole.height);
  ctx.textBaseline = 'middle';
  frames.forEach((frame, i) => {
    const x = GAP_PX + (i % columns) * across;
    const y = GAP_PX + Math.floor(i / columns) * down;
    paint(small, film.frame(frame.t), { theme, scale });
    ctx.drawImage(tile, x, y);
    const isSaid = (r) => r.start - 0.2 <= frame.t && frame.t < r.end + 0.5;
    const row = frame.row ?? rows.findLast(isSaid);
    const place = { x: x + INDENT_PX, y: y + height, width: width - 2 * INDENT_PX };
    writeFoot(ctx, frame, row, { ...place, foot });
  });
  return png(whole);
}

/** The time, the note and the sentence under one frame. */
function writeFoot(ctx, { t, note, bad }, row, { x, y, width, foot }) {
  const digits = t % 0.1 > 0.005 && !note ? 2 : 1;
  ctx.font = "600 18px 'Figtree'";
  ctx.fillStyle = bad ? COLOURS.bad : COLOURS.note;
  ctx.fillText(`${t.toFixed(digits)} s  ${note}`, x, y + 15);
  ctx.font = `500 ${foot.size}px 'Figtree'`;
  ctx.fillStyle = COLOURS.sentence;
  const lines = wrapped(ctx, row ? `${row.n}  ${row.text}` : '', width, foot.lines);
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
