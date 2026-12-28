/** What every piece of a timeline has: it says itself where it is, and is written on the timeline. */
export const piece = {
  ownLabel: true,
  ownSign: ['no', 'ok', 'busy'],
  ownGhost: true,
  sizes: false,
  pointsOnly:
    'it is a place to point at: .mark(), focus(), zoom(); how it looks is written on the timeline: .to({ ... })',
};
