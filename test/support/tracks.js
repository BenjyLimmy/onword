// When a part of a built film changes, read off its tracks, in seconds.

/** When a part sets out for its n-th colour. */
export const colouredAt = (part, n = 0) => part.tracks.as.keys[n].t;

/** When a part that comes is there, and stands. */
export const arrivedAt = (part) => {
  const coming = part.seen.keys.at(-1);
  return coming.t + coming.d;
};
