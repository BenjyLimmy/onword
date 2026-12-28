// Runs beside the page: builds the film for itself, hashes its display lists, writes its pictures.
import { hash, loadFonts, paint } from '../draw/index.js';
import { copyPixels } from './pixels.js';
import { PICTURE_ROWS, rowsOf, STRIP_ROWS, WIDTH } from './shape.js';
import { captionStrip } from './strip.js';

const ROW_BYTES = WIDTH * 4;
/** A video has whole blocks of 16 rows; those too many are cropped away. */
const codedRows = (rows) => Math.ceil(rows / 16) * 16;
const SAME_DB = 99;
/**
 * The right frame comes out at 50 to 62. Closer than this nobody tells it from the one beside it: in a slow fade the
 * encoder shows a picture twice sooner than change all of it by so little, and what comes out is nearer to the other.
 */
const SEEN_DB = 45;

// the page has one: it loads this file only to say why a worker cannot
self.document ??= { fonts: self.fonts, createElement: () => new OffscreenCanvas(1, 1) };

let film;
let theme;
let fps;
let rows;
let picture;
/** Null in a film without captions. */
let strip;
let stripCanvas;
/** What the strip shows in the memory of the converter. */
let shown;
let converter;
let memory;
// in the memory of the converter: the canvas, this frame, the one before it, the packed bytes
let places;
const slots = [];

const displayList = (frame) => film.frame(frame / fps);

/** Drawn without the graphics card, so the pixels are the same every time. */
function canvasOf(height) {
  const canvas = new OffscreenCanvas(WIDTH, height);
  return canvas.getContext('2d', { alpha: false, willReadFrequently: true });
}

async function loadConverter() {
  const url = new URL('yuv.wasm', import.meta.url);
  const { instance } = await WebAssembly.instantiateStreaming(fetch(url));
  converter = instance.exports;
  memory = new Uint8Array(converter.memory.buffer);
}

function dividedMemory() {
  const codedBytes = WIDTH * codedRows(rows) * 1.5;
  const canvas = Math.ceil(converter.__heap_base.value / 64) * 64;
  const now = canvas + ROW_BYTES * rows;
  const before = now + codedBytes;
  const packed = before + codedBytes;
  // also the cropped rows: a byte of 0 would need escaping
  memory.fill(16, now, packed);
  return { canvas, now, before, packed };
}

/** Puts a list on this canvas, and its pixels into the converter's memory, from the row `top` on. */
async function drawAt(top, context, list) {
  paint(context, list, { theme });
  const drawn = new VideoFrame(context.canvas, { timestamp: 0 });
  const from = places.canvas + ROW_BYTES * top;
  await copyPixels(drawn, memory.subarray(from, from + ROW_BYTES * context.canvas.height));
  drawn.close();
}

/** Draws a frame as I420 at `place` in the converter's memory. */
async function draw(frame, place) {
  await drawAt(0, picture, displayList(frame));
  const list = strip?.at(frame / fps);
  if (list !== shown) {
    await drawAt(PICTURE_ROWS, stripCanvas, list);
    shown = list;
  }
  converter.conv(places.canvas, place, rows);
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
  const [seen, coded] = [WIDTH * rows, WIDTH * codedRows(rows)];
  const planes = [
    [0, seen],
    [coded, seen / 4],
    [coded * 1.25, seen / 4],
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

  async open({ url, voice, captions, ...look }) {
    ({ theme, fps } = look);
    const keyOf = (who, text) => `${who}|${text}`;
    const spoken =
      voice && new Map(voice.filter(Boolean).map((line) => [keyOf(line.who, line.text), line]));
    const module = await import(url);
    film = module.default.build(spoken && ((who, text) => spoken.get(keyOf(who, text))));
    rows = rowsOf(captions);
    places = dividedMemory();
    picture = canvasOf(PICTURE_ROWS);
    strip = captions ? captionStrip(film) : null;
    stripCanvas = strip && canvasOf(STRIP_ROWS);
    shown = undefined;
    return film.duration;
  },

  /** What the strip says, and when. */
  captions: () => strip?.captions ?? [],

  hash({ from, to }) {
    return Array.from({ length: to - from }, (_, i) => {
      const list = displayList(from + i);
      return hash(strip ? [list, strip.at((from + i) / fps)] : list);
    });
  },

  /** The seconds of those hashed so far in which something could not be drawn. */
  undrawn: () => film.undrawn,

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
    put(converter.head(places.packed, rows));
    for (let i = 0; i < same.length; i++) {
      if (same[i]) {
        put(converter.pack(places.now, places.now, places.packed, i, rows));
        continue;
      }
      [places.now, places.before] = [places.before, places.now];
      await draw(from + i, places.now);
      put(converter.pack(places.now, places.before, places.packed, i, rows));
    }
    return end;
  },

  /** How like a decoded picture is to a frame, and to the frames beside it where those differ. */
  async compare({ url, frame, beside }) {
    const response = await fetch(url);
    const decoded = new Uint8Array(await response.arrayBuffer());
    if (decoded.length !== WIDTH * rows * 1.5)
      throw new Error(`frame ${frame} did not come out of the mp4`);
    const like = async (other) => {
      await draw(other, places.now);
      return likeness(places.now, decoded);
    };
    return alone(async () => {
      const own = await like(frame);
      const others = [];
      if (own < SEEN_DB) {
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
