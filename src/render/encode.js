// One chunk of pictures as H.264.

import { ffmpeg, whole } from '../system/index.js';
import { flags } from './ffmpeg-flags.js';

const TUNING = 'aq-mode=0:no-deblock=1:chroma-qp-offset=-4';
const BT709 = '-color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709';

/** Encodes the first `bytes` of a slot's file, which hold `frames` pictures. */
export async function encode(file, bytes, { out, frames }, { fps, preset, crf }) {
  await whole(out, (part) =>
    ffmpeg([
      ...flags(`-threads 1 -f h264 -framerate ${fps} -i`),
      `subfile,,start,0,end,${bytes},,:${file}`,
      ...flags(`-frames:v ${frames} -filter_threads 1`),
      ...flags(`-c:v libx264 -preset ${preset} -crf ${crf} -x264-params ${TUNING}`),
      ...flags(`-threads 1 -g ${10 * fps} -pix_fmt yuv420p ${BT709}`),
      // an mp4 says its length in ms unless told otherwise, and then every join is up to half a ms off
      ...flags('-video_track_timescale 15360 -movie_timescale 15360 -fflags +bitexact'),
      part,
    ]),
  );
}
