/**
 * Icons on a grid of 48, one stroke of 3.5 with round ends and joins, drawn to fill 38 to 40 of the
 * 48. `lines`: the strokes; `inside`: the closed outline, filled when a colour is given; `dots`:
 * small solid parts. In a new one keep strokes at least 7 apart, so that they stay open at 40 px,
 * and use at most three closed shapes.
 */
export const GRID = 48;
export const STROKE = 3.5;

const circle = (x, y, r) =>
  `M${x} ${y - r}A${r} ${r} 0 1 1 ${x} ${y + r}A${r} ${r} 0 1 1 ${x} ${y - r}Z `;
const roundedBox = (x, y, w, h, r) =>
  `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z `;
const icon = (closed, open = '', dots = '', inside = closed) => ({
  inside,
  lines: closed + open,
  dots,
});

const gear = (() => {
  const n = 8;
  const at = (r, a) => `${(24 + r * Math.sin(a)).toFixed(2)} ${(24 - r * Math.cos(a)).toFixed(2)}`;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    d += `${i ? 'L' : 'M'}${at(14.6, a - 0.25)}L${at(19.6, a - 0.17)}A19.6 19.6 0 0 1 ${at(19.6, a + 0.17)}L${at(14.6, a + 0.25)}`;
  }
  return `${d}Z `;
})();

export const icons = {
  server: icon(
    roundedBox(6, 6.5, 36, 35, 5),
    'M6 24H42 M28 15.3H34.5 M28 32.7H34.5',
    circle(14.5, 15.3, 2.4) + circle(14.5, 32.7, 2.4),
  ),
  database: icon(
    'M7 12.5C7 8 14.6 5 24 5C33.4 5 41 8 41 12.5V35.5C41 40 33.4 43 24 43C14.6 43 7 40 7 35.5Z ',
    'M7 12.5C7 17 14.6 20 24 20C33.4 20 41 17 41 12.5 M7 24C7 28.5 14.6 31.5 24 31.5C33.4 31.5 41 28.5 41 24',
  ),
  file: icon(
    'M28 5H14A4 4 0 0 0 10 9V39A4 4 0 0 0 14 43H34A4 4 0 0 0 38 39V15Z ',
    'M28 5V15H38 M17.5 25H30.5 M17.5 33.5H26',
  ),
  person: icon(
    `${circle(24, 14.5, 8.5)}M7.5 42C7.5 34 14.5 29.5 24 29.5C33.5 29.5 40.5 34 40.5 42Z `,
  ),
  people: icon(
    `${circle(18, 16, 7.3)}M4.5 41C4.5 33.6 10 29.5 18 29.5C26 29.5 31.5 33.6 31.5 41Z `,
    'M31 9.2A7.3 7.3 0 0 1 31 22.8 M36.5 30.4C41 32 43.5 35.6 43.5 41H39.5',
  ),
  browser: icon(
    roundedBox(5, 7.5, 38, 33, 5),
    'M5 18H43',
    circle(12, 12.9, 1.9) + circle(18.2, 12.9, 1.9),
  ),
  phone: icon(roundedBox(12.5, 4.5, 23, 39, 5), 'M21 36.5H27'),
  laptop: icon(roundedBox(8.5, 9, 31, 22.5, 4), 'M4 39H44'),
  lock: icon(
    roundedBox(8.5, 21, 31, 22, 5),
    'M15.5 21V14A8.5 8.5 0 0 1 32.5 14V21 M24 31V35',
    circle(24, 30.4, 2.6),
  ),
  unlock: icon(
    roundedBox(8.5, 21, 31, 22, 5),
    'M15.5 21V13A8.5 8.5 0 0 1 31.6 9.2 M24 31V35',
    circle(24, 30.4, 2.6),
  ),
  key: icon(circle(14.5, 24, 9.8), 'M24.3 24H43.5V32 M34.5 24V30.5'),
  certificate: icon(
    circle(35, 28.5, 7),
    'M22.5 35H9A4 4 0 0 1 5 31V11A4 4 0 0 1 9 7H39A4 4 0 0 1 43 11V16 M12.5 16H30 M12.5 24.5H21 M30.8 34.5V44L35 41.2L39.2 44V34.5',
    '',
    roundedBox(5, 7, 38, 28, 4) + circle(35, 28.5, 7),
  ),
  clock: icon(circle(24, 24, 19), 'M24 13V24L31.5 28.5'),
  cloud: icon(
    'M13.5 38.5A9.7 9.7 0 0 1 12.2 19.2A12.6 12.6 0 0 1 36 17.5A10.6 10.6 0 0 1 34 38.5Z ',
  ),
  globe: icon(
    circle(24, 24, 19),
    'M5 24H43 M24 5C18 10.5 15.8 17 15.8 24C15.8 31 18 37.5 24 43C30 37.5 32.2 31 32.2 24C32.2 17 30 10.5 24 5',
  ),
  loop: icon(
    '',
    'M7 24A17 17 0 0 1 37.6 13.7 M38.6 4.5V14.5H28.6 M41 24A17 17 0 0 1 10.4 34.3 M9.4 43.5V33.5H19.4',
    '',
    circle(24, 24, 17),
  ),
  gear: icon(gear, circle(24, 24, 6.2)),
  terminal: icon(roundedBox(5, 7.5, 38, 33, 5), 'M13 17.5L19.8 24L13 30.5 M25 31H34'),
  mail: icon(roundedBox(5, 9.5, 38, 29, 5), 'M7 14L21 25.6C22.8 27 25.2 27 27 25.6L41 14'),
  bell: icon(
    'M24 7C16.6 7 12 12.2 12 19.2V26L7.6 32.8C7 34 7.6 35 8.9 35H39.1C40.4 35 41 34 40.4 32.8L36 26V19.2C36 12.2 31.4 7 24 7Z ',
    'M24 3.8V7 M19 41C20 43 21.8 44 24 44C26.2 44 28 43 29 41',
  ),
  search: icon(circle(20.5, 20.5, 14.5), 'M31.2 31.2L43 43'),
  shield: icon('M24 4.5L40 10.5V22.5C40 32.6 33.5 39.8 24 43.8C14.5 39.8 8 32.6 8 22.5V10.5Z '),
  disk: icon(
    roundedBox(7.5, 5, 33, 38, 5),
    `${circle(24, 19.5, 9.3)}M15 36.3H22`,
    circle(24, 19.5, 2.4) + circle(33, 36.3, 2.1),
  ),
  chip: icon(
    roundedBox(12, 12, 24, 24, 4),
    'M19 12V5 M29 12V5 M19 43V36 M29 43V36 M12 19H5 M12 29H5 M43 19H36 M43 29H36',
    roundedBox(19.8, 19.8, 8.4, 8.4, 1.5),
  ),
  car: icon(
    '',
    'M8.4 34H6.5A2.5 2.5 0 0 1 4 31.5V27C4 24.8 5.2 23.6 7.2 23.2L11.5 22.3L16.4 14.3C17.2 13 18.4 12.3 20 12.3H28.4C30 12.3 31.2 12.9 32.1 14.1L38 22.3L41 23C43 23.5 44 24.8 44 26.8V31.5A2.5 2.5 0 0 1 41.5 34H39.6 M19.6 34H28.4 M11.5 22.3H38 M24.5 12.3V22.3 ' +
      circle(14, 34, 5.4) +
      circle(34, 34, 5.4),
    '',
    'M4 34V27C4 24.8 5.2 23.6 7.2 23.2L11.5 22.3L16.4 14.3C17.2 13 18.4 12.3 20 12.3H28.4C30 12.3 31.2 12.9 32.1 14.1L38 22.3L41 23C43 23.5 44 24.8 44 26.8V34Z ' +
      circle(14, 34, 5.4) +
      circle(34, 34, 5.4),
  ),
  branch: icon(
    circle(13.5, 10, 5.2) + circle(13.5, 38, 5.2) + circle(35, 14, 5.2),
    'M13.5 15.2V32.8 M35 19.2C35 27.5 27 26 20.5 27.4C16 28.4 13.5 30 13.5 32.8',
  ),
  package: icon(
    'M24 4.5L41 14V34L24 43.5L7 34V14Z ',
    'M7 14L24 23.5L41 14 M24 23.5V43.5 M15.6 9.2L32.4 18.7',
  ),
  queue: icon(
    roundedBox(4.5, 13.5, 9, 21, 3) +
      roundedBox(19.5, 13.5, 9, 21, 3) +
      roundedBox(34.5, 13.5, 9, 21, 3),
  ),
  check: icon('', 'M7.5 25.5L18.5 36.5L40.5 12.5'),
  cross: icon('', 'M11 11L37 37 M37 11L11 37'),
  warning: icon(
    'M20.5 7.6L4.7 34.9A4 4 0 0 0 8.2 41H39.8A4 4 0 0 0 43.3 34.9L27.5 7.6A4 4 0 0 0 20.5 7.6Z ',
    'M24 18V26.5',
    circle(24, 33.4, 2.4),
  ),
  question: icon(
    circle(24, 24, 19),
    'M18.3 19.2C18.3 15.6 20.8 13.5 24 13.5C27.4 13.5 29.8 15.6 29.8 18.7C29.8 23 24 23.2 24 27.6',
    circle(24, 34, 2.4),
  ),
  folder: icon(
    'M5 13A4 4 0 0 1 9 9H17.5L22.5 15H39A4 4 0 0 1 43 19V35A4 4 0 0 1 39 39H9A4 4 0 0 1 5 35Z ',
  ),
  eye: icon(
    'M4 24C8.5 15.5 15.5 11 24 11C32.5 11 39.5 15.5 44 24C39.5 32.5 32.5 37 24 37C15.5 37 8.5 32.5 4 24Z ',
    circle(24, 24, 6),
  ),
  house: icon('M8 21.5L24 7L40 21.5V37A4 4 0 0 1 36 41H12A4 4 0 0 1 8 37Z ', 'M19.5 41V30H28.5V41'),
  bolt: icon('M27 4.5L10 27H22.5L20.5 43.5L38 20.5H25.5Z '),
};

/** Other words for the same things. */
const ALSO = {
  package: 'container box image parcel cube artifact',
  laptop: 'computer pc desktop machine',
  phone: 'mobile smartphone',
  person: 'user human customer client',
  people: 'users team crowd group',
  database: 'db store',
  file: 'document page paper note',
  browser: 'website window web app',
  globe: 'internet world network',
  chip: 'cpu processor',
  disk: 'storage drive volume',
  clock: 'time timer watch',
  gear: 'settings cog kernel engine',
  loop: 'sync retry refresh repeat cycle controller',
  mail: 'email envelope letter message',
  house: 'home',
  bolt: 'lightning power flash fast',
  check: 'ok yes tick done',
  cross: 'no x wrong',
  warning: 'alert error danger',
  key: 'secret password token',
  lock: 'locked secure private',
  unlock: 'unlocked open',
  branch: 'git fork',
  terminal: 'console shell command',
  bell: 'notification alarm',
  search: 'find magnifier look',
  server: 'host backend service',
  cloud: 'internet',
  certificate: 'cert licence',
  question: 'help why',
  folder: 'directory',
  eye: 'see view watch',
  shield: 'protection firewall guard',
  queue: 'line buffer',
  car: 'vehicle',
};

export const alias = Object.fromEntries(
  Object.entries(ALSO).flatMap(([name, words]) => words.split(' ').map((w) => [w, name])),
);
