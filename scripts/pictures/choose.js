// Which pictures a run of scripts/pictures.js draws, and which it then marks as current.
import { near } from '../../src/problems.js';
import { Stop } from '../../src/system/index.js';

const USAGE = 'node scripts/pictures.js [--all | name ...]';

/** A name as it stands in docs/media/sources.json, or without its folder. */
function named(word, shots) {
  const found = shots.filter(({ name }) => name === word || name.split('/').at(-1) === word);
  if (found.length) return found;
  const nearest = near(
    word,
    shots.map(({ name }) => name),
  ).slice(0, 3);
  throw new Stop(`there is no picture "${word}"; the nearest are ${nearest.join(', ')}`);
}

function wanted(args, shots, isOld) {
  const isAll = args.includes('--all');
  const isOption = args.some((word) => word.startsWith('-') && word !== '--all');
  if (isOption || (isAll && args.length > 1)) throw new Stop(USAGE);
  if (isAll) return shots;
  if (!args.length) return shots.filter(isOld);
  const asked = new Set(args.flatMap((word) => named(word, shots)));
  return shots.filter((shot) => asked.has(shot));
}

/**
 * @returns {{ drawn: object[], stamps: object, left: string[] }} the shots to draw; the stamps to
 *   write, in which only what is drawn is new; the names of those that stay older than their source
 */
export function choose(args, shots, { known, stamp, isThere }) {
  const isOld = (shot) => known[shot.name] !== stamp(shot) || !isThere(shot);
  const drawn = wanted(args, shots, isOld);
  const stampOf = (shot) => (drawn.includes(shot) ? stamp(shot) : known[shot.name]);
  return {
    drawn,
    stamps: Object.fromEntries(
      shots.map((shot) => [shot.name, stampOf(shot)]).filter(([, mark]) => mark),
    ),
    left: shots.filter((shot) => !drawn.includes(shot) && isOld(shot)).map(({ name }) => name),
  };
}
