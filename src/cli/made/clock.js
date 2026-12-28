// Seconds as a player shows them, 8:26.4, and as they are typed.

/** `8:26.4`; of an hour and more `1:02:03.0`. */
export function clock(seconds) {
  const tenths = Math.round(seconds * 10);
  const parts = [Math.floor(tenths / 36000), Math.floor(tenths / 600) % 60];
  const rest = ((tenths % 600) / 10).toFixed(1).padStart(4, '0');
  return parts[0]
    ? `${parts[0]}:${String(parts[1]).padStart(2, '0')}:${rest}`
    : `${parts[1]}:${rest}`;
}

/** The seconds of `506.4` and of `8:26.4`; NaN of anything else. */
export function readSeconds(word) {
  if (!/^(\d+:){0,2}(\d+\.?\d*|\.\d+)$/.test(word)) return Number.NaN;
  return word.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
}
