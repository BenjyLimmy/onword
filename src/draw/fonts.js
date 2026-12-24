// The faces that come with the repository, and how the canvas is told which to use.

export const FACES = {
  ui: ['Figtree', 'Figtree-400_800', '400 800'],
  mono: ['DM Mono', 'DMMono-500', '500'],
  math: ['KaTeX_Main', 'KaTeX_Main-Regular', '400'],
  'math.bold': ['KaTeX_MainBold', 'KaTeX_Main-Bold', '400'],
  'math.italic': ['KaTeX_Math', 'KaTeX_Math-Italic', '400'],
  'math.1': ['KaTeX_Size1', 'KaTeX_Size1-Regular', '400'],
  'math.2': ['KaTeX_Size2', 'KaTeX_Size2-Regular', '400'],
  'math.3': ['KaTeX_Size3', 'KaTeX_Size3-Regular', '400'],
  'math.4': ['KaTeX_Size4', 'KaTeX_Size4-Regular', '400'],
  'math.ams': ['KaTeX_AMS', 'KaTeX_AMS-Regular', '400'],
};

let ready = null;
export let fontsIn = false;

/** Loads every face from assets/fonts. Measuring before this has finished is an error. */
export function loadFonts(base = new URL('../../assets/fonts/', import.meta.url).href) {
  ready ??= loadAll(base);
  return ready;
}

async function loadAll(base) {
  await Promise.all(
    Object.values(FACES).map(async ([family, file, weight]) => {
      const face = new FontFace(family, `url(${base}${file}.woff2) format('woff2')`, { weight });
      document.fonts.add(await face.load());
    }),
  );
  fontsIn = true;
}

export const cssFont = (face, weight, size) =>
  `${weightOf(face, weight)} ${size}px '${FACES[face][0]}'`;

function weightOf(face, asked) {
  if (face === 'ui') return asked;
  return face === 'mono' ? 500 : 400;
}
