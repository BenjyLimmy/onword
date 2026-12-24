// Some words of a whole become other words, and the rest of it stays.

import { rig } from '../../part/index.js';
import { called } from '../../problems.js';

/** The verb to() of a piece that points at words: its whole says how, with `reword(piece, words, how)`. */
export const rewording = {
  to(words, how) {
    const { parent } = this.home;
    if (parent.def.reword) parent.def.reword.call(parent, this, String(words), how);
    else
      rig.film.problem(
        `the words ${called(this, rig.film)} cannot become others`,
        `say it of the whole: ${parent.def.name}.to(...)`,
      );
    return this;
  },
};

/** Changes a prop of the whole, with other words in place of those from..to. */
export function replaceIn(whole, prop, [from, to], words, how) {
  const now = whole.now[prop];
  whole.change(prop, now.slice(0, from) + words + now.slice(to), how);
}
