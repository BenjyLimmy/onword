// The parts of a film as chapters of its mp4, which a player shows by their titles.

/** A film that begins without a card has a first chapter with its own title: a player needs one from the first second. */
const SOON_S = 0.5;

/** @returns {{ from: number, to: number, title: string }[]} in seconds, one after the other to the end; none for a film without parts */
export function chaptersOf({ title, chapters }, seconds) {
  if (!chapters.length) return [];
  const starts = chapters.map((one) => ({ from: one.t, title: one.title }));
  if (starts[0].from > SOON_S) starts.unshift({ title });
  starts[0].from = 0;
  return starts.map((one, i) => ({ ...one, to: starts[i + 1]?.from ?? seconds }));
}

const escaped = (text) => text.replace(/[=;#\\\n]/g, '\\$&');
const ms = (seconds) => Math.round(seconds * 1000);

/** The chapters as ffmpeg reads them. */
export const asMetadata = (chapters) =>
  [
    ';FFMETADATA1',
    ...chapters.map(
      ({ from, to, title }) =>
        `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${ms(from)}\nEND=${ms(to)}\ntitle=${escaped(title)}`,
    ),
    '',
  ].join('\n');

/** What is wrong with the chapters found in a file: [{ start_time, tags: { title } }]. */
export function chapterFaults(found, chapters) {
  if (found.length !== chapters.length)
    return [`it has ${found.length} chapters, and the film ${chapters.length}`];
  const at = chapters.findIndex(
    ({ from, title }, i) =>
      found[i].tags?.title !== title || Math.abs(Number(found[i].start_time) - from) > 0.05,
  );
  if (at < 0) return [];
  const { start_time: from, tags } = found[at];
  return [`its chapter ${at + 1} is "${tags?.title}" at ${from} s, not "${chapters[at].title}"`];
}
