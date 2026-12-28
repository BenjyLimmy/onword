// What several calls of ffmpeg have in common.

/** A command line whose values hold no space, as a list. */
export const flags = (line) => line.split(' ');

export const COPY_BITEXACT = flags(
  '-c copy -video_track_timescale 15360 -movie_timescale 15360 -fflags +bitexact',
);
