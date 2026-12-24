// What can be done in a terminal: run a command, print, scroll.

import { clamp, LAST, linear, Node, problem, rig } from '../../part/index.js';
import { widestRow } from '../shared/text-rows.js';
import { isWaitingPrompt, line, linesWithWords, newPrompt, promptText, rowsOf } from './line.js';
import { linesOf } from './output.js';
import { tellWrongName, titleFor } from './window-title.js';

const MOST_ROWS = 11;

export const terminalVerbs = {
  /** Types a command, then shows what it says. */
  run(cmd, output) {
    const { film } = rig;
    const out = linesOf(output);
    const over = output !== undefined;
    nameWindow(this, String(cmd));
    let ask = this.kids.at(-1);
    if (!isWaitingPrompt(ask)) {
      ask = newPrompt(this.now.prompt);
      this.put([ask]);
    }
    fitWindow(this, [cmd]);
    ask.setOwn({ high: rowsOf(`${promptText(ask.now)}${cmd}`).length });
    if (film.onStage(this) && !film.still) typeCommand(this, ask, cmd, out, over);
    else {
      ask.setOwn({ text: cmd, caret: 0 });
      followOutput(this, out, over);
    }
    return endOfOutput(this, out.length, ask);
  },
  /** Says something, line by line, as a running program does. */
  print(s) {
    const { film } = rig;
    const out = linesOf(s);
    if (!out.length) {
      problem('print() of nothing', "give it a text: .print('listening on 8080')");
      return this;
    }
    const [first] = this.kids;
    if (this.kids.length === 1 && isWaitingPrompt(first) && !this.used) turnIntoLog(this, first);
    const { t } = film;
    film.t = Math.max(t, this.busyUntil ?? 0);
    followOutput(this, out, false, Math.min(0.09 * out.length, LAST.staggerAll));
    film.t = t;
    return endOfOutput(this, out.length);
  },
  /** Puts lines under the others, or over a prompt that waits, and scrolls as far as it must. */
  put(list, above) {
    const kids = this.kids.filter((k) => k !== above);
    const end = (k) => k.now.row + k.now.high;
    let at = kids.length ? end(kids.at(-1)) : 0;
    for (const x of list) {
      x.tracks.row.first = at;
      at += x.now.high;
    }
    if (above) {
      above.change('row', at, { d: LAST.state });
      at += above.now.high;
    }
    this.setOwn({ rows: clamp(at, this.now.rows, MOST_ROWS) });
    const scroll = Math.max(0, at - MOST_ROWS);
    if (scroll > this.now.scroll) this.change('scroll', scroll, { d: LAST.state });
    this.setKids([...kids, ...list, ...(above ? [above] : [])].filter((k) => end(k) > scroll));
  },
  reset() {
    const first = this.members.target(this.shown);
    Node.prototype.reset.call(this);
    this.setKids(first);
    return this;
  },
};

/** A window that is only printed to is a log: it never had a prompt. */
function turnIntoLog(node, prompt) {
  prompt.tracks.caret.first = 0;
  prompt.tracks.prompt.first = '';
  prompt.seen.first = 0;
  node.log = true;
  node.members.first = node.members.first.filter((k) => k !== prompt);
  for (const key of node.members.keys) key.to = key.to.filter((k) => k !== prompt);
  node.ever.delete(prompt);
}

/** The command appears letter by letter, the program thinks, its output comes. */
function typeCommand(node, ask, cmd, out, over) {
  const { film } = rig;
  const letters = Math.min(String(cmd).length, 80);
  const typing = clamp(letters / 24, 0.4, 2);
  const thinking = 0.3;
  const coming = out.length ? LAST.enter + Math.min(0.09 * out.length, 0.9) : 0.1;
  const whole = typing + thinking + coming;
  const start = Math.max(film.t, node.readyAt);
  const least = Math.min(whole, 0.8 + 0.02 * letters);
  node.journey(clamp(film.limit - start, least, whole), (t, d) => {
    const pace = d / whole;
    const now = film.t;
    ask.change('text', cmd, { t, d: 0 });
    ask.change('typed', 0, { t, d: 0 });
    ask.change('typed', 1, { t, d: typing * pace, ease: linear });
    film.t = t + (typing + thinking) * pace;
    ask.change('caret', 0, { t: film.t, d: 0.1 });
    followOutput(node, out, over, coming * pace);
    film.t = now;
  });
}

/** The title of the window: the command, when the author gave none; and one that names another command is told. */
function nameWindow(terminal, cmd) {
  if (terminal.now.label && !terminal.named) {
    tellWrongName(terminal, cmd);
    return;
  }
  const { program, title } = titleFor(cmd);
  if (!title || terminal.log) return;
  if (!terminal.named) terminal.tracks.label.first = program; // its bar is there from the start
  terminal.named = true;
  if (terminal.now.label !== title) terminal.change('label', title);
}

/** Lines at the end, one after the other within `seconds`, and a new prompt when the program is over. */
function followOutput(terminal, out, over, seconds = 0) {
  const { film } = rig;
  const { t } = film;
  const last = terminal.kids.at(-1);
  const prompt = !terminal.log && isWaitingPrompt(last) ? last : null;
  terminal.used = true;
  fitWindow(terminal, out);
  const list = out.map((text) => line(text, { high: rowsOf(text).length }));
  if (over) list.push(newPrompt(terminal.now.prompt));
  const step = film.onStage(terminal) && !film.still ? seconds / Math.max(list.length, 1) : 0;
  film.mute++;
  list.forEach((x, i) => {
    film.t = t + step * i;
    terminal.put([x], prompt);
  });
  film.mute--;
  if (step) film.sound('arrive', t);
  terminal.busyUntil = film.t + step;
  film.t = t;
}

function fitWindow(terminal, lines) {
  const widths = lines.map((text) => widestRow(rowsOf(`${terminal.log ? '' : '$ '}${text}`)));
  terminal.setOwn({ wide: Math.max(terminal.now.wide, ...widths) });
}

/** What was just printed, as one piece. */
function endOfOutput(terminal, n, ask) {
  if (!n) return ask;
  const said = linesWithWords(terminal);
  return n > 1 ? terminal.span(said.slice(-n)) : said.at(-1);
}
