/**
 * Every number of the look. A hue has `blue` (a solid piece), `.on` (text on it), `.edge` (its
 * thick lower edge), `.soft` (a pale area), `.line` (curves, links, outlines) and `.ink` (words in
 * that colour).
 */
export const HUES = ['blue', 'green', 'yellow', 'red', 'purple', 'teal'];

/**
 * neutrals: ground (the frame), surface (a card), sunk (a well, a frame around things), line
 * (rules, grid), rim (the border of a card), edge (its thick lower edge), faint (scaffolding that
 * must still be seen), muted (second text), ink
 */
const paper = {
  ground: '#f7f6f2',
  surface: '#ffffff',
  sunk: '#efede5',
  line: '#dcd8cc',
  rim: '#c4c0b2',
  edge: '#c4c0b2',
  faint: '#878d86',
  muted: '#56615a',
  ink: '#16211b',
  hues: {
    blue: ['#2f72c4', '#ffffff', '#1d4c88', '#dce9f8', '#2f72c4', '#265fa6'],
    green: ['#1f6b3a', '#ffffff', '#134626', '#deefe1', '#1f6b3a', '#1f6b3a'],
    yellow: ['#f0cf55', '#16211b', '#b8990f', '#fdf1c4', '#a37e00', '#866700'],
    red: ['#c94a55', '#ffffff', '#8b2c36', '#fae1e1', '#c94a55', '#b23a46'],
    purple: ['#6b2a76', '#ffffff', '#45184d', '#eee0f0', '#6b2a76', '#6b2a76'],
    teal: ['#12857f', '#ffffff', '#0a5651', '#d3efec', '#12857f', '#0f726d'],
  },
};

const night = {
  ground: '#1c2320',
  surface: '#29322e',
  sunk: '#161c19',
  line: '#3d4843',
  rim: '#4d5a54',
  edge: '#101511',
  faint: '#7a867f',
  muted: '#aab5ae',
  ink: '#ecefe8',
  hues: {
    blue: ['#86b1e6', '#101a16', '#4d739f', '#28394d', '#86b1e6', '#9dc1ee'],
    green: ['#74bb91', '#101a16', '#437a5a', '#234031', '#74bb91', '#90cda8'],
    yellow: ['#eecf78', '#101a16', '#a58a3c', '#46401f', '#eecf78', '#eecf78'],
    red: ['#e47a6c', '#101a16', '#9a483d', '#4d2b28', '#e47a6c', '#f09c90'],
    purple: ['#b98cb8', '#101a16', '#7c5a7b', '#3f3041', '#b98cb8', '#cfa8ce'],
    teal: ['#95dadd', '#101a16', '#5a9396', '#23464a', '#95dadd', '#a9e4e6'],
  },
};

const TONES = ['', '.on', '.edge', '.soft', '.line', '.ink'];
const byName = ({ hues, ...n }) => {
  const o = { ...n };
  for (const h in hues)
    hues[h].forEach((v, i) => {
      o[h + TONES[i]] = v;
    });
  return o;
};

const terminal = {
  ...night,
  ground: '#16211b',
  surface: '#16211b',
  sunk: '#0f1713',
  line: '#33423a',
  rim: '#16211b',
  edge: '#0a100d',
};

export const themes = {
  paper: { colours: byName(paper), terminal: byName(terminal) },
  night: {
    colours: byName(night),
    terminal: byName({ ...night, ground: '#121815', surface: '#121815', rim: '#3d4843' }),
  },
};

export const WIDTH = { hair: 2, thin: 3, normal: 5, bold: 8 };
export const RADIUS = { s: 10, m: 18, l: 26, xl: 36 };
export const TEXT = { s: 40, m: 52, l: 72, xl: 104 };
export const DASH = [3.4, 2.6]; // on, off, in stroke widths
export const FRAME = { w: 1920, h: 1080, margin: 96 };
/** The whole picture, in px. */
export const STAGE = { w: 1920, h: 1080 };

/**
 * Share of its strength a quiet thing keeps; on the dark ground it needs a little more to stay
 * readable.
 */
export const QUIET = { paper: 0.3, night: 0.38 };

/** Extra space between letters, in shares of the text size: large text is set tighter. */
export const tracking = (size, face) => (face !== 'ui' || size <= 60 ? 0 : -0.015);
