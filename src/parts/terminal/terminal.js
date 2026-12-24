// The part terminal: a window with a prompt.

import { part } from '../../part/index.js';
import {
  drawTitleBar,
  LETTER_PX,
  ROW_PX,
  SIDE_PX,
  TOP_PX,
  titleBarHeight,
} from '../shared/mono.js';
import { roundThing } from '../shared/rings.js';
import { linesWithWords, newPrompt } from './line.js';
import { terminalVerbs } from './terminal-verbs.js';

const LEAST_ROWS = 3;
const LEAST_LETTERS = 24;

export const terminal = part('terminal', {
  doc:
    "terminal(title?, { prompt: '$' }): the title is the name of the machine; without one the window is called after the command that runs. .run(cmd, output): the command is typed, then the output comes line by line: a text of one or more lines, or a table [['NAME', 'READY'], ['web-1', '1/1']]; " +
    'without output the program keeps running and .print(s) adds what it says. A window that is only printed to is a log, without a prompt. It scrolls when it is full (11 rows). ' +
    ".at('web-1'), .mark('web-1'): the newest line that begins with it, or else that text in the newest line that has it; .at(2) the second line",
  example: `const laptop = terminal('laptop');
show(laptop);
say\`Ask what is running, \${() => laptop.run('kubectl get pods', [['NAME', 'READY'], ['web-1', '1/1'], ['web-2', '0/1']])}and you get a list.\`;
say\`The second one \${() => laptop.mark('web-2')}is not ready.\`;
say\`What it says itself \${() => laptop.run('kubectl logs web-2 --follow')}is in its log. \${() => laptop.print('waiting for the database')}It waits.\`;
say\`And then \${() => laptop.print('ready')}it is there.\`;`,
  args: ['label'],
  framed: true,
  ownLabel: true,
  look: 'rimmed',
  sizes: false,
  sizesWhy: 'its text has one size, and it takes the room its lines need; leave size out',
  inner: ['put'],
  hidden: ['rows', 'wide', 'scroll'],
  atStart: ['prompt'],
  props: {
    prompt: ['fixed', '$'],
    rows: ['fixed', LEAST_ROWS],
    wide: ['fixed', LEAST_LETTERS],
    scroll: ['number', 0],
  },
  get: {
    ring() {
      return roundThing(this);
    },
  },
  make({ prompt }) {
    this.setKids([newPrompt(prompt ?? '$')]);
  },
  size(pen, s) {
    const title = s.label ? pen.measure(s.label, { size: 's' }) : 0;
    return {
      w: Math.max(s.wide * LETTER_PX, title) + 2 * SIDE_PX,
      h: titleBarHeight(s) + s.rows * ROW_PX + 2 * TOP_PX,
    };
  },
  draw(pen, s) {
    pen.group({ scope: 'terminal' }, () => {
      pen.rect(0, 0, s.w, s.h, {
        fill: 'surface',
        stroke: s.hue ? s.tone.rim : 'rim',
        width: 'thin',
        radius: 'l',
      });
      drawTitleBar(pen, s, s.w);
    });
  },
  clip(_pen, s) {
    const bar = titleBarHeight(s);
    return { x: 4, y: bar + (bar ? 4 : 10), w: s.w - 8, h: s.h - bar - (bar ? 10 : 20) };
  },
  reads() {
    const words = this.kids.flatMap((k) => k.text.split(/\s+/).filter(Boolean));
    return Math.min(12, words.length);
  },
  find(key, nth) {
    const said = linesWithWords(this);
    if (typeof key === 'number') return said[key - 1];
    const starts = said.filter((k) => k.text === key || k.text.startsWith(`${key} `));
    if (starts.length && nth === undefined) return starts.at(-1);
    return said.findLast((k) => k.def.find.call(k, key, nth))?.at(key, nth);
  },
  keys() {
    return this.kids.map((k) => k.text.trim()).filter(Boolean);
  },
  verbs: terminalVerbs,
});
