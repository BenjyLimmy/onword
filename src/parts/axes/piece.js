// What all pieces on axes share.

import { problem, rig } from '../../part/index.js';

/** The window as the axes have worked it out for this frame. */
export const windowNow = (node) => node.home.parent.s;

export const plotRect = (_pen, _s, up) => ({
  x: up.x0,
  y: up.y1,
  w: up.x1 - up.x0,
  h: up.y0 - up.y1,
});

/** Getters: a message names a piece by its words, or by the name of its colour. */
export const titleGetters = {
  text() {
    const label = this.tracks.label.target();
    return typeof label === 'string' ? label : '';
  },
  title() {
    const { name } = this.def;
    if (this.text) return `${name} "${this.text}"`;
    const as = this.tracks.as.target();
    const hue = Object.entries(rig.film?.colours ?? {}).find(([, colour]) => colour === as)?.[0];
    return hue ? `${name} (${hue})` : name;
  },
};

export const LOOK_OPTIONS = ['as', 'state', 'label'];
export const CURVE_OPTIONS = [...LOOK_OPTIONS, 'upTo', 'keep', 'from', 'to', 'smooth', 'dashed'];

/** The verb `hold` of a piece at which nothing can stand. */
export const holdsNothing = {
  hold() {
    problem(`${this.title} holds nothing`, 'hold it at a place on it: ax.at(3, 9).hold(...)');
    return this;
  },
};
