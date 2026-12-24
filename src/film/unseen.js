// Changes of which nothing is to be seen: a state that a drawing does not show yet, a value that
// nothing follows at that time. Nobody waits for them, and they are no step.

/** Where in a change it is looked for: at its end first, where nearly every one is seen. */
const LOOKS = [1, 0.5, 0.25, 0.75];

export const unseen = {
  /** Whether the run before found nothing of this change in the picture. Every run counts them in the same order. */
  isUnseen(node, kind, track, t, d) {
    if (!track || !d || this.still) return false;
    const group = `${this.cues.length}|${kind}|${node ? this.nodes.indexOf(node) : ''}`;
    const nth = this.trackChanges.filter((change) => change.group === group).length;
    const name = `${group}|${nth}`;
    const key = track.keys.findLast((one) => one.t === t);
    const isUnseen = !!this.lastRun?.unseen.has(name);
    this.trackChanges.push({ group, name, node, cue: this.cue, track, key, t, d, isUnseen });
    return isUnseen;
  },

  /**
   * The names of the changes that leave the picture as it would be without them. What one run has
   * seen stays seen: `before` holds what the one before did not see.
   */
  unseenChanges(before) {
    const left = this.trackChanges.filter(({ name }) => !before || before.has(name));
    return new Set(left.filter((change) => !isSeen(this, change)).map(({ name }) => name));
  },
};

function isSeen(film, { track, key, t, d }) {
  return LOOKS.some((share) => {
    const look = () => JSON.stringify(film.frame(t + share * d));
    return look() !== track.without([key], look);
  });
}
