/** The orders of colours that the converter reads. A canvas gives one of them on macOS; on Linux it may be RGBX or RGBA. */
const READABLE = ['BGRX', 'BGRA'];

/** Copies the pixels of a VideoFrame into `area`, blue first. */
export async function copyPixels(picture, area) {
  const isReadable = READABLE.includes(picture.format);
  await picture.copyTo(area, isReadable ? {} : { format: 'BGRX' });
}
