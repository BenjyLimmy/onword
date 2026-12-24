// Longer rests, put where the voice is quietest.

import { RATE } from './wav.js';

const LOOK_S = 0.04; // the quietest place may lie so far beside the silence
const EDGE_S = 0.008; // of a fade
const WINDOW = Math.round(0.01 * RATE);

/** The middle of the quietest 10 ms between two words, as a sample, and how loud it is there. */
export function quietest(samples, from, to) {
  const middle = ((from + to) / 2) * RATE;
  const first = Math.max(0, Math.round((from - LOOK_S) * RATE));
  const last = Math.min(samples.length - WINDOW, Math.round((to + LOOK_S) * RATE));
  let at = Math.max(0, Math.min(samples.length, Math.round(middle)));
  let least = Infinity;
  for (let i = first; i <= last; i += WINDOW >> 2) {
    let energy = 0;
    for (let k = i; k < i + WINDOW; k++) energy += samples[k] * samples[k];
    const offMiddle = Math.abs(i + WINDOW / 2 - middle) / RATE;
    const cost = energy / WINDOW + offMiddle * 1e-9;
    if (cost < least) {
      least = cost;
      at = i + (WINDOW >> 1);
    }
  }
  return { at, level: Math.sqrt(Math.max(0, least)) };
}

/** The voice of a line with the silence of its rests, `add` seconds each, put between its words. */
export function rested(samples, rests = []) {
  if (!rests.length) return samples;
  const cuts = rests
    .map(({ from, to, add }) => ({
      at: quietest(samples, from, to).at,
      add: Math.round(add * RATE),
    }))
    .sort((a, b) => a.at - b.at);
  const silence = cuts.reduce((sum, cut) => sum + cut.add, 0);
  const out = new Float32Array(samples.length + silence);
  const edge = Math.round(EDGE_S * RATE);
  let from = 0;
  let put = 0;
  for (const { at, add } of [...cuts, { at: samples.length, add: 0 }]) {
    for (let i = from; i < at; i++) {
      const fadeIn = from ? Math.min(1, (i - from) / edge) : 1;
      const fadeOut = add ? Math.min(1, (at - i) / edge) : 1;
      out[put + i - from] = samples[i] * fadeIn * fadeOut;
    }
    put += at - from + add;
    from = at;
  }
  return out;
}
