// Wav files.

import { readFileSync } from 'node:fs';

export const RATE = 48000;

/** How one sample is read, by the format's tag (1: whole numbers, 3: float) and its bits. */
const READERS = {
  '1/8': (bytes, at) => (bytes[at] - 128) / 128,
  '1/16': (bytes, at) => bytes.readInt16LE(at) / 32768,
  '1/24': (bytes, at) => bytes.readIntLE(at, 3) / 8388608,
  '1/32': (bytes, at) => bytes.readInt32LE(at) / 2147483648,
  '3/32': (bytes, at) => bytes.readFloatLE(at),
  '3/64': (bytes, at) => bytes.readDoubleLE(at),
};
const EXTENSIBLE = 0xfffe;

function readFormat(bytes, at, size) {
  const tag = bytes.readUInt16LE(at);
  return {
    tag: tag === EXTENSIBLE && size >= 26 ? bytes.readUInt16LE(at + 24) : tag,
    channels: bytes.readUInt16LE(at + 2),
    rate: bytes.readUInt32LE(at + 4),
    bits: bytes.readUInt16LE(at + 14),
  };
}

/** The format of a wav, and where its samples lie. */
function readHeader(bytes, name) {
  const isWav =
    bytes.length >= 12 &&
    bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.toString('latin1', 8, 12) === 'WAVE';
  if (!isWav) throw new Error(`${name}: not a RIFF/WAVE file`);
  let format = null;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const id = bytes.toString('latin1', at, at + 4);
    const start = at + 8;
    const size = Math.min(bytes.readUInt32LE(at + 4), bytes.length - start);
    if (id === 'fmt ') format = readFormat(bytes, start, size);
    if (id === 'data') {
      if (!format) break;
      if (!format.channels || !format.rate) throw new Error(`${name}: bad header`);
      return { ...format, start, size };
    }
    at = start + size + (size & 1);
  }
  throw new Error(`${name}: no ${format ? 'data' : 'fmt'} chunk`);
}

/** Any number of channels becomes one. */
export function readWav(file) {
  const isPath = typeof file === 'string';
  const bytes = isPath ? readFileSync(file) : file;
  const name = isPath ? file : 'wav buffer';
  const { tag, channels, rate, bits, start, size } = readHeader(bytes, name);
  const read = READERS[`${tag}/${bits}`];
  if (!read) throw new Error(`${name}: unsupported format (tag ${tag}, ${bits} bits)`);
  const width = bits / 8;
  const samples = new Float32Array(Math.floor(size / (width * channels)));
  for (let i = 0; i < samples.length; i++) {
    const frame = start + i * width * channels;
    let sum = 0;
    for (let channel = 0; channel < channels; channel++)
      sum += read(bytes, frame + channel * width);
    samples[i] = sum / channels;
  }
  return { samples, rate };
}

/** A 16-bit wav at 48 kHz with the same samples on both channels. */
export function stereoWav(samples) {
  const size = samples.length * 4;
  const wav = Buffer.alloc(44 + size);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + size, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 4, 28);
  wav.writeUInt16LE(4, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(size, 40);
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32768)));
    wav.writeInt16LE(value, 44 + i * 4);
    wav.writeInt16LE(value, 46 + i * 4);
  }
  return wav;
}
