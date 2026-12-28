// Runs in the headless page: loads a film file, builds it, answers questions about it.
import {
  drawEach,
  drawingsFail,
  examine,
  goingOn,
  numbersAt,
  refusedAtOtherPaces,
  strips,
} from '../check/index.js';
import { loadFonts, paint } from '../draw/index.js';
import * as library from '../index.js';
import { beginFile, explain, filesBeside, lineOf } from '../problems.js';
import { framesOfMade } from './made.js';
import { canvas, movements, passages, png, sheet, tiles, words } from './tiles.js';

let film = null;
/** What the film file exports. */
let source = null;
let loads = 0;

/**
 * Loads a film file afresh and builds it.
 * @param {string} url
 * @param {object[]} [voice] [{ who, text, words: [[from, to]], duration }]: the lines that are spoken already
 */
async function open(url, voice) {
  await loadFonts();
  loads += 1;
  beginFile(new URL(url).href);
  try {
    source = (await import(`${url}?${loads}`)).default;
  } catch (error) {
    return failed(error);
  }
  if (!source?.build) {
    return failed(
      { message: 'the file does not export a film' },
      'write: export default film(title, () => { ... })',
    );
  }
  const spoken = voice && new Map(voice.map((v) => [`${v.who}|${v.text}`, v]));
  film = source.build(spoken && ((who, text) => spoken.get(`${who}|${text}`)));
  if (film.broken) return { problems: about().problems, failed: true };
  return about();
}

/** What is said of a file that cannot be loaded. The browser gives the line of a syntax error only in its own report, so it can be 0 here. */
function failed(error, repair) {
  const [what, fix] = explain(error);
  return {
    problems: [{ line: lineOf(error), what, fix: repair ?? fix }],
    failed: true,
  };
}

/** The facts of the film that is open, as data that can leave the page. */
const about = () => ({
  title: film.title,
  theme: film.theme,
  duration: film.duration,
  problems: film.problems.map(({ line, what, fix }) => ({ line, what, fix })),
  terms: film.terms ?? {},
  lines: film.lines.map(({ who, text, start, end, line, words, rests }) => ({
    who,
    text,
    start,
    end,
    line,
    words,
    rests,
  })),
  cues: film.cues.map(({ line, word, at, t, from, settled, source }) => ({
    line,
    word,
    at,
    t,
    from,
    settled,
    source,
  })),
  sounds: film.sounds,
  hearsNamedOnly: film.hearsNamedOnly,
  pictures: film.pictures.length,
  chapters: film.chapters.map(({ t, title }) => ({ t, title })),
});

/** What the pen says when it is given what it does not have: the picture would lack what was to be drawn. */
const OF_THE_PEN = /\bpen: |cannot be drawn at/;

/** What is wrong with the film when these seconds of it are drawn, or all of them without any. */
function problemsAt(times) {
  drawEach(film, times);
  drawingsFail(film, times);
  const { problems } = about();
  return { problems, isUndrawn: problems.some(({ what }) => OF_THE_PEN.test(what)) };
}

/** One frame in full size. Here and below `asked` is the theme that the command asks for, before the one of the film. */
function look(t, asked) {
  const whole = canvas(1920, 1080);
  paint(whole.getContext('2d', { alpha: false }), film.frame(t), { theme: asked ?? film.theme });
  return png(whole);
}

/** What a film can show, with what each says about itself. */
const parts = () =>
  Object.entries(library)
    .filter(([, value]) => value.def?.doc)
    .map(([name, { def }]) => ({ name, doc: def.doc, example: def.example, colours: def.colours }));

window.rig = {
  filesBeside,
  open,
  check() {
    const undrawable = drawingsFail(film);
    return { ...examine(film), undrawable };
  },
  /** The film is built anew for this: nothing may be asked about it afterwards. */
  atOtherPaces: () => refusedAtOtherPaces(source, film),
  problemsAt,
  goingOn: (t) => goingOn(film, t),
  look,
  sheet: ({ theme: asked } = {}) => sheet(film, { theme: asked ?? film.theme }),
  numbers: (times) => numbersAt(film, times),
  tiles: (times, asked) => tiles(film, times, asked ?? film.theme),
  /** One sheet of the sentences with their frames, counted from 0; null behind the last one. */
  words: (n, asked) => words(film, n, asked ?? film.theme),
  /** The same of what happens in them, in a stretch of the film or in all of it. */
  strips: (n, asked, stretch) => movements(film, n, asked ?? film.theme, stretch),
  /** The same of stretches that the author names. */
  stretches: (n, asked, list) => passages(film, n, asked ?? film.theme, list),
  /** What is so only for a moment in these sentences: where the strips have to be read. */
  fleeting: (stretch) =>
    strips(film, stretch)
      .filter(({ fleeting }) => fleeting.length)
      .map(({ row, times, fleeting }) => ({ n: row.n, t: times[0], what: fleeting })),
  /** Frames of an mp4 side by side, or one alone. No film is open for it. */
  framesOfMade,
  parts,
  names: () => Object.keys(library),
};
window.ready = true;
