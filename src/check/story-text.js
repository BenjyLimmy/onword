// The changes of a sentence in words.
import { changesOf } from './change-text.js';

const THEN_S = 0.3; // so long after another change the next one is told with "then"
const PLURAL = { is: 'are', has: 'have', goes: 'go' };

/** What is told of both, one after the other as it is seen: a message where it lands. */
export const inOrder = (told) =>
  told
    .sort((a, b) => a.t - b.t || a.rank - b.rank)
    .map(({ text, t }, i, all) => {
      if (!i) return text;
      return `${t - all[i - 1].t >= THEN_S ? '; then ' : '; '}${text}`;
    })
    .join('');

/** Joins the same change of many things, at one moment or one by one with nothing else between. */
function grouped(changes) {
  const groups = [];
  let first = 0; // the first group of this moment
  for (const [i, change] of changes.entries()) {
    const { verb, kind, name, t, node } = change;
    if (i && t - changes[i - 1].t >= THEN_S) first = groups.length;
    const isSame = (group) => group?.verb === verb && group.kind === kind;
    const goesOn = first === groups.length && isSame(groups.at(-1));
    const group = groups.slice(first).find(isSame) ?? (goesOn ? groups.at(-1) : null);
    if (!group) {
      groups.push({ ...change, names: [name], nodes: new Set([node]), last: t });
      continue;
    }
    group.isOneByOne ||= t - group.last >= THEN_S;
    group.last = t;
    if (group === groups[first - 1]) first -= 1;
    // a cell that gets a colour and fills is one cell
    const isNew = !node || !group.nodes.has(node);
    group.nodes.add(node);
    if (!group.names.includes(name) || (name === kind && isNew)) group.names.push(name);
  }
  return groups;
}

const pluralVerb = (verb) =>
  verb.replace(/^\w+/, (word) => PLURAL[word] ?? word.replace(/ies$/, 'y').replace(/s$/, ''));

function groupText({ verb, kind, names, isOneByOne }) {
  if (!names[0]) return verb;
  if (kind === 'show') return `${verb}: ${names.at(-1)}`;
  if (names.length === 1) return `${names[0]} ${verb}`;
  const isOneName = names.every((name) => name === names[0]);
  const who =
    names.length > 3 || isOneName
      ? `${names.length} ${kind.replace(/s?$/, 's')}`
      : names.join(', ');
  return `${who} ${pluralVerb(verb)}${isOneByOne ? ' one by one' : ''}`;
}

/** The changes in words, in the order of time. @returns {{ text, t, rank }[]} */
export function describe(film, events) {
  const all = changesOf(film, events);
  const named = all.filter(({ kind, name }) => !kind || name !== kind); // `edge appears` says nothing beside `"7c5" appears`
  const changes = (named.length ? named : all).sort((a, b) => a.t - b.t);
  return grouped(changes)
    .map((group) => ({ t: group.t, rank: group.rank, text: groupText(group) }))
    .sort((a, b) => a.t - b.t || a.rank - b.rank);
}
