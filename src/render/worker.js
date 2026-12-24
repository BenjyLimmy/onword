// Runs beside the page: builds the film for itself, hashes its display lists, writes its pictures.
import { hash, loadFonts, paint } from '../draw/index.js';
import { copyPixels } from './pixels.js';

const WIDTH = 1920;
const HEIGHT = 1080;
const CODED_HEIGHT = 1088; // whole blocks of 16 rows; the last 8 are cropped away
const CANVAS_BYTES = WIDTH * HEIGHT * 4;
const CODED_BYTES = WIDTH * CODED_HEIGHT * 1.5;
const SAME_DB = 99;
const SURE_DB = 58; // the right frame comes out at about 62: closer than 58 it is this one

self.document = { fonts: self.fonts, createElement: () => new OffscreenCanvas(1, 1) };

let film;
let theme;
let fps;
let canvas;
let context;
let converter;
let memory;
// in the memory of the converter: the canvas, this picture, the one before it, the packed bytes
let places;
const slots = [];

const displayList = (frame) => film.frame(frame / fps);

async function loadConverter() {
  const url = new URL('yuv.wasm', import.meta.url);
  const { instance } = await WebAssembly.instantiateStreaming(fetch(url));
  converter = instance.exports;
  memory = new Uint8Array(converter.memory.buffer);
  const start = Math.ceil(converter.__heap_base.value / 64) * 64;
  const now = start + CANVAS_BYTES;
  const before = now + CODED_BYTES;
  places = { canvas: start, now, before, packed: before + CODED_BYTES };
  // also the cropped rows: a byte of 0 would need escaping
  for (const place of [now, before]) memory.fill(16, place, place + CODED_BYTES);
}

/** Draws a frame as I420 at `place` in the converter's memory. */
async function draw(frame, place) {
  paint(context, displayList(frame), { theme });
  const picture = new VideoFrame(canvas, { timestamp: 0 });
  await copyPixels(picture, memory.subarray(places.canvas, places.canvas + CANVAS_BYTES));
  picture.close();
  converter.conv(places.canvas, place);
}

let lastLook = Promise.resolve();
/** Two pictures that are compared at the same time would be drawn into the same memory. */
function alone(work) {
  const next = lastLook.then(work);
  lastLook = next.catch(() => {});
  return next;
}

/** Signal to noise in dB between the picture at `place` and one from ffmpeg; 99: the same. */
function likeness(place, decoded) {
  const planes = [
    [0, WIDTH * HEIGHT],
    [WIDTH * CODED_HEIGHT, (WIDTH * HEIGHT) / 4],
    [WIDTH * CODED_HEIGHT * 1.25, (WIDTH * HEIGHT) / 4],
  ];
  let noise = 0;
  let from = 0;
  for (const [offset, size] of planes) {
    const own = memory.subarray(place + offset, place + offset + size);
    for (let i = 0; i < size; i++) {
      const difference = own[i] - decoded[from + i];
      noise += difference * difference;
    }
    from += size;
  }
  return noise ? Math.min(SAME_DB, 10 * Math.log10((255 * 255 * from) / noise)) : SAME_DB;
}

const commands = {
  async warm() {
    await Promise.all([loadFonts(), loadConverter(), import('../index.js')]);
  },

  async open({ url, voice, ...look }) {
    ({ theme, fps } = look);
    const keyOf = (who, text) => `${who}|${text}`;
    const spoken =
      voice && new Map(voice.filter(Boolean).map((line) => [keyOf(line.who, line.text), line]));
    const module = await import(url);
    film = module.default.build(spoken && ((who, text) => spoken.get(keyOf(who, text))));
    canvas = new OffscreenCanvas(WIDTH, HEIGHT);
    // willReadFrequently: drawn without the graphics card, so the pixels are the same every time
    context = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    return film.duration;
  },

  hash({ from, to }) {
    return Array.from({ length: to - from }, (_, i) => hash(displayList(from + i)));
  },

  /** A slot is a file in the storage of the browser, which ffmpeg reads from the profile folder. */
  async slot({ id, mark }) {
    const folder = await navigator.storage.getDirectory();
    const file = await folder.getFileHandle(`slot-${id}`, { create: true });
    slots[id] = await file.createSyncAccessHandle();
    slots[id].write(new TextEncoder().encode(mark));
  },

  /**
   * One chunk, as H.264 without what did not change: far less to write and read than raw pictures.
   * `same[i]`: frame from + i has the list of the one before. Returns the bytes written.
   */
  async pack({ slot, from, same }) {
    let end = 0;
    const put = (size) => {
      const bytes = memory.subarray(places.packed, places.packed + size);
      if (slots[slot].write(bytes, { at: end }) !== size) throw new Error('the disk is full');
      end += size;
    };
    put(converter.head(places.packed));
    for (let i = 0; i < same.length; i++) {
      if (same[i]) {
        put(converter.pack(places.now, places.now, places.packed, i));
        continue;
      }
      [places.now, places.before] = [places.before, places.now];
      await draw(from + i, places.now);
      put(converter.pack(places.now, places.before, places.packed, i));
    }
    return end;
  },

  /** How like a decoded picture is to a frame, and to the frames beside it where those differ. */
  async compare({ url, frame, beside }) {
    const response = await fetch(url);
    const decoded = new Uint8Array(await response.arrayBuffer());
    if (decoded.length !== WIDTH * HEIGHT * 1.5)
      throw new Error(`frame ${frame} did not come out of the mp4`);
    const like = async (other) => {
      await draw(other, places.now);
      return likeness(places.now, decoded);
    };
    return alone(async () => {
      const own = await like(frame);
      const others = [];
      if (own < SURE_DB) {
        for (const other of beside) others.push(await like(other));
      }
      return { own, others };
    });
  },
};

self.onmessage = async ({ data: [id, name, argument] }) => {
  try {
    self.postMessage([id, await commands[name](argument)]);
  } catch (error) {
    self.postMessage([id, null, String(error.stack || error)]);
  }
};
