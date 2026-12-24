// What the values of a film and the states of its own drawings are at some seconds: why something stands where it stands.
import { bare, lineOf, short } from '../problems.js';

const rounded = (value) => String(Math.round(value * 100) / 100);

function asText(value) {
  if (typeof value === 'number') return rounded(value);
  if (Array.isArray(value) && value.length < 4) return `[${value.map(asText).join(', ')}]`;
  return typeof value === 'string' ? short(value, 12) : '...';
}

/** Each quantity as { line, of, name, read(): its value at the second that is asked for }. `name` is missing for a value(): only the file says how its author calls it; `nth`: which of the values of its line it is. */
function quantitiesOf(film) {
  const seen = new Map();
  const values = film.values.map((value) => {
    const line = lineOf(value.site);
    seen.set(line, (seen.get(line) ?? 0) + 1);
    return { line, of: 'value', nth: seen.get(line), read: () => value.now };
  });
  const drawings = film.nodes.filter(({ def, homes }) => def.name === 'custom' && homes.length);
  const states = drawings.flatMap((node) =>
    node.def.states.map((name) => ({
      line: lineOf(node.site),
      of: short(bare(node, film).replace(/^"|"$/g, ''), 16),
      name,
      read: () => (film.presence(node) > 0.01 ? node.read()[name] : undefined),
    })),
  );
  return [...values, ...states];
}

/** @returns {{ line, of, name, nth, texts: (string|null)[] }[]} a row for each quantity, a text for each second; null: it is not in the picture */
export function numbersAt(film, times) {
  const all = quantitiesOf(film);
  const rows = all.map(({ read, ...quantity }) => ({ ...quantity, texts: [] }));
  for (const t of times) {
    const at = Math.min(t, film.duration);
    film.at(at, () => {
      all.forEach(({ read }, i) => {
        const value = read();
        rows[i].texts.push(value === undefined ? null : asText(value));
      });
    });
  }
  return rows.filter(({ texts }) => texts.some((text) => text !== null));
}
