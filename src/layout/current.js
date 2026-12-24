// The picture that is being laid out; only solve.js sets it.

// { film, pen, t0, t1, d, phase }; `d`: seconds that its parts take to their places
export let current = null;

export const setCurrent = (picture) => {
  current = picture;
};

/** One pace for all that moves at one moment: a frame and what is in it arrive together. */
export const paceAt = (t) => (Math.abs(t - current.t0) < 1e-6 ? current.d : current.film.paceAt(t));

export const inPicture = (t) => t > current.t0 && t < current.t1;

/** The scale of a phase: the first ones of a picture may have a larger one than the picture. */
export const scaleOf = (phase, k) => phase.k ?? k;

export const secondsShown = () => Math.min(current.t1, current.film.duration) - current.t0;
