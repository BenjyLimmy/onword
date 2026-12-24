// Effects are softer while someone speaks.

import { RATE } from './wav.js';

const DUCK_DB = -4;
const BLOCK = 480;
const BLOCK_S = BLOCK / RATE;
const AUDIBLE = 0.005;
const HOLD_BLOCKS = 20;
const DOWN_S = 0.04;
const UP_S = 0.25;

function isLoud(voice, block) {
  const end = Math.min(voice.length, (block + 1) * BLOCK);
  for (let i = block * BLOCK; i < end; i++) {
    if (Math.abs(voice[i]) > AUDIBLE) return true;
  }
  return false;
}

/** 0 to 1 for each block: quick to rise with a voice, held through short gaps, slow to fall. */
function speaking(voice) {
  const blocks = Math.ceil(voice.length / BLOCK);
  const out = new Float32Array(blocks + 1);
  const quick = 1 - Math.exp(-BLOCK_S / DOWN_S);
  const slow = 1 - Math.exp(-BLOCK_S / UP_S);
  let quietBlocks = Infinity;
  let level = 0;
  for (let block = 0; block < blocks; block++) {
    quietBlocks = isLoud(voice, block) ? 0 : quietBlocks + 1;
    const target = quietBlocks <= HOLD_BLOCKS ? 1 : 0;
    level += (target - level) * (target > level ? quick : slow);
    out[block] = level;
  }
  out[blocks] = level;
  return out;
}

/** Lowers the effects where the voice is heard. In place. */
export function duck(effects, voice) {
  const speech = speaking(voice);
  const floor = 10 ** (DUCK_DB / 20);
  for (let i = 0; i < effects.length; i++) {
    if (effects[i] === 0) continue;
    const block = Math.floor(i / BLOCK);
    const share = (i - block * BLOCK) / BLOCK;
    const level = speech[block] + (speech[block + 1] - speech[block]) * share;
    effects[i] *= 1 + (floor - 1) * level;
  }
}
