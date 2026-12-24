// The film that is being built or drawn, and how a part tells it what is wrong.

/** One film at a time. `running`: its body runs; `isAsked`: a film that is made answers a question. */
export const rig = { film: null, running: false, isAsked: false };

/** Parts and values made while no film runs: in the file of a film, but outside its body. */
export const madeOutsideFilm = new Set();

export function problem(what, fix, at) {
  if (rig.film) {
    rig.film.problem(what, fix, at);
  } else {
    const e = new Error(`${what}: ${fix}`);
    e.author = true;
    throw e;
  }
}
