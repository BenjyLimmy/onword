// Runs in the headless page: builds a film and draws pictures of it.
import { createPen, hash, inspect, loadFonts, paint } from '../../src/draw/index.js';

const FRAME = { w: 1920, h: 1080, margin: 96 }; // px
const TEXT_PX = 56; // all lengths in px of a frame, which is 1920 wide
const LINE_PX = 76;
const LINES = 2;
const PADDING_PX = 40;
const CAPTION_PX = LINES * LINE_PX + 2 * PADDING_PX;
const UNDERLINE_PX = 40; // below the middle of the words
const MARGIN_PX = 90; // above and below what is drawn
const LEAD_S = 0.15; // a change starts so long before its word

let film = null;

/** Word times are estimated, whatever was spoken on this computer: then a second is the same picture everywhere. */
export async function open(url) {
  await loadFonts();
  film = (await import(url)).default.build();
  return { duration: film.duration, problems: film.problems.map(({ what }) => what) };
}

/** The sentence that is spoken at second `t`: its words, and which of them change the picture. */
function sentenceAt(t) {
  const line = film.lines.findLast(({ start }) => start - LEAD_S <= t) ?? film.lines[0];
  const cues = film.cues.filter((cue) => film.lines[cue.line] === line);
  const sentences = [[]];
  for (const { text, start } of line.words) {
    const changes = cues.some(
      (cue) => cue.word === text && Math.abs(cue.at + LEAD_S - start) < 0.01,
    );
    sentences.at(-1).push({ text, said: start - LEAD_S <= t, changes });
    if (/[.?!]$/.test(text)) sentences.push([]);
  }
  return sentences.findLast(([first]) => first?.said) ?? sentences[0];
}

/** The words in rows that fit the frame. */
function rowsOf(words, pen, style) {
  const most = FRAME.w - 2 * FRAME.margin;
  const space = pen.measure('n n', style) - pen.measure('nn', style);
  const rows = [];
  let x = Infinity;
  for (const word of words) {
    const width = pen.measure(word.text, style);
    if (x + width > most) {
      rows.push({ words: [], width: 0 });
      x = 0;
    }
    const row = rows.at(-1);
    row.words.push({ ...word, x, width });
    row.width = x + width;
    x = row.width + space;
  }
  return rows;
}

/** The narration at second `t` as a display list of its own. */
function captionAt(t) {
  const pen = createPen().start();
  const style = { size: TEXT_PX, weight: 600 };
  pen.rect(0, 0, FRAME.w, CAPTION_PX, { fill: 'sunk' });
  const rows = rowsOf(sentenceAt(t), pen, style);
  const middle = CAPTION_PX / 2 - ((rows.length - 1) * LINE_PX) / 2;
  for (const [i, { words, width }] of rows.entries()) {
    const y = middle + i * LINE_PX;
    const left = (FRAME.w - width) / 2;
    for (const word of words) {
      const x = left + word.x;
      const fill = word.said ? 'ink' : 'faint';
      pen.text(word.text, x, y, { ...style, fill });
      if (word.changes) {
        const under = y + UNDERLINE_PX;
        pen.line(x, under, x + word.width, under, { stroke: fill, width: 'normal' });
      }
    }
  }
  return pen.finish();
}

/** How far the drawing reaches up and down in these frames, with a margin. The rest of a frame is empty and is cut off. */
function cutOf(lists) {
  const seen = lists.flatMap((list) => inspect(list)).filter(({ alpha }) => alpha > 0);
  const top = seen.reduce((least, { y0 }) => Math.min(least, y0), Infinity) - MARGIN_PX;
  const bottom = seen.reduce((most, { y1 }) => Math.max(most, y1), -Infinity) + MARGIN_PX;
  return { top: Math.max(0, Math.floor(top)), bottom: Math.min(FRAME.h, Math.ceil(bottom)) };
}

/** One picture as a PNG in base64: the frame between the cuts, and below it the narration when it is asked for. */
function painted(list, words, { theme, width, cut }) {
  const scale = width / FRAME.w;
  const draw = (what, height) => {
    const canvas = new OffscreenCanvas(width, Math.round(height * scale));
    paint(canvas.getContext('2d', { alpha: false }), what, { theme, scale });
    return canvas;
  };
  const top = Math.round(cut.top * scale);
  const high = Math.round(cut.bottom * scale) - top;
  const picture = draw(list, FRAME.h);
  const caption = words && draw(words, CAPTION_PX);
  const height = high + (caption?.height ?? 0);
  const whole = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = whole.getContext('2d', { alpha: false });
  ctx.drawImage(picture, 0, top, width, high, 0, 0, width, high);
  if (caption) ctx.drawImage(caption, 0, high);
  return whole.toDataURL('image/png').split(',')[1];
}

/** One frame, cut to what is in it. @param look { theme, width } */
export function still(t, look) {
  const list = film.frame(t);
  return painted(list, null, { ...look, cut: cutOf([list]) });
}

/**
 * A stretch of the film with its narration as text.
 * @param {{ from, to, still }} seconds
 * @returns {{ frames: { png: string, ms: number }[], still: string }} a frame that looks like the one before it only makes that one last longer
 */
export function clip({ from, to, still: calm }, { fps, ...look }) {
  const times = Array.from({ length: Math.round((to - from) * fps) }, (_, i) => from + i / fps);
  const lists = times.map((t) => film.frame(t));
  const cut = cutOf(lists);
  const frames = [];
  let last = null;
  for (const [i, t] of times.entries()) {
    const words = captionAt(t);
    const seen = hash([lists[i], words]);
    if (seen === last) frames.at(-1).ms += 1000 / fps;
    else frames.push({ png: painted(lists[i], words, { ...look, cut }), ms: 1000 / fps });
    last = seen;
  }
  return { frames, still: painted(film.frame(calm), captionAt(calm), { ...look, cut }) };
}
