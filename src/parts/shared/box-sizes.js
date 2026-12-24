// The sizes of a box and of the words in it.

/** Icon and text sizes and the room round them, by the size of the box; the small form has its icon beside the name. */
const BOX_SIZES = {
  m: {
    icon: 104,
    high: 122,
    pad: 46,
    gap: 14,
    radius: 'l',
    least: 270,
    top: 34,
    foot: 30,
    line: 62,
    sub: 's',
    under: 50,
  },
  l: {
    icon: 150,
    high: 164,
    pad: 60,
    gap: 20,
    radius: 'xl',
    least: 360,
    top: 46,
    foot: 40,
    line: 84,
    sub: 'm',
    under: 64,
  },
  xl: {
    icon: 210,
    high: 230,
    pad: 80,
    gap: 26,
    radius: 'xl',
    least: 480,
    top: 60,
    foot: 54,
    line: 122,
    sub: 'm',
    under: 64,
  },
};
export const boxSize = (s) => BOX_SIZES[s.size] ?? BOX_SIZES.m;

export const SMALL_BOX = { icon: 48, high: 88, pad: 30, gap: 16, least: 140, line: 46, under: 44 };
/** The icon beside the name at these sizes, for { beside: true }. */
export const ICON_BESIDE_PX = { m: 72, l: 100, xl: 150 };
/** How much further from the name an icon stands beside it than over it. */
export const BESIDE_GAP_PX = 8;

export const NAME_STYLE = { weight: 700 };
export const SUB_STYLE = { weight: 500 };

export const countLines = (pen, s, style) => pen.lines(s, style).length;
