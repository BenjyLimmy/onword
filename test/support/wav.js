// Writes wav files, for the tests of the sound and for the voice of the tests.
export const HEADER_BYTES = 44;
const PCM = 1;
const FLOAT = 3;

/** One channel as the bytes of a wav file. */
export function wavBytes(samples, { rate = 24000, float = false, bits = 16 } = {}) {
  const sampleBytes = float ? 4 : bits / 8;
  const dataBytes = samples.length * sampleBytes;
  const wav = Buffer.alloc(HEADER_BYTES + dataBytes);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(HEADER_BYTES - 8 + dataBytes, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(float ? FLOAT : PCM, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * sampleBytes, 28);
  wav.writeUInt16LE(sampleBytes, 32);
  wav.writeUInt16LE(sampleBytes * 8, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(dataBytes, 40);
  samples.forEach((value, i) => {
    const at = HEADER_BYTES + i * sampleBytes;
    if (float) wav.writeFloatLE(value, at);
    else wav.writeInt16LE(Math.round(value * 32767), at);
  });
  return wav;
}
