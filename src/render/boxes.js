// The boxes of an mp4 file.

import { closeSync, openSync, readSync, statSync, writeSync } from 'node:fs';

const ENABLED = 1;

function* boxesIn(fd, from, to) {
  const head = Buffer.alloc(16);
  for (let at = from; at + 8 <= to; ) {
    readSync(fd, head, 0, 16, at);
    let size = head.readUInt32BE(0);
    let start = at + 8;
    if (size === 1) {
      size = Number(head.readBigUInt64BE(8));
      start += 8;
    } else if (size === 0) size = to - at;
    yield { name: head.toString('latin1', 4, 8), start, end: at + size };
    at += size;
  }
}

function readTrack(fd, trak) {
  const track = {};
  const bytes = Buffer.alloc(12);
  for (const box of boxesIn(fd, trak.start, trak.end)) {
    if (box.name === 'tkhd') {
      readSync(fd, bytes, 0, 4, box.start);
      track.flagsAt = box.start + 3;
      track.flags = bytes[3];
    }
    if (box.name !== 'mdia') continue;
    for (const inner of boxesIn(fd, box.start, box.end)) {
      if (inner.name !== 'hdlr') continue;
      readSync(fd, bytes, 0, 12, inner.start);
      track.kind = bytes.toString('latin1', 8, 12);
    }
  }
  return track;
}

/** Reads the boxes of an mp4 down to the track headers. */
function readTracks(fd, size) {
  const names = [];
  const tracks = [];
  for (const box of boxesIn(fd, 0, size)) {
    names.push(box.name);
    if (box.name !== 'moov') continue;
    for (const inner of boxesIn(fd, box.start, box.end))
      if (inner.name === 'trak') tracks.push(readTrack(fd, inner));
  }
  return { names, subtitles: tracks.filter(({ kind }) => kind === 'sbtl' || kind === 'text') };
}

/** Whether the index comes before the pictures, and whether subtitles start on. */
export function readLayout(file) {
  const fd = openSync(file, 'r');
  const { names, subtitles } = readTracks(fd, statSync(file).size);
  closeSync(fd);
  return {
    indexFirst: names.indexOf('moov') <= names.indexOf('mdat'),
    subtitlesOn: subtitles.some(({ flags }) => flags & ENABLED),
  };
}

/** ffmpeg turns an only subtitle track on: this clears the flag, so that subtitles start off. */
export function turnSubtitlesOff(file) {
  const fd = openSync(file, 'r+');
  for (const { flags, flagsAt } of readTracks(fd, statSync(file).size).subtitles)
    writeSync(fd, Buffer.from([flags & ~ENABLED]), 0, 1, flagsAt);
  closeSync(fd);
}
