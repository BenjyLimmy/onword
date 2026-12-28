// The example of a part as a film of its own.
import { NAME } from '../project.js';

/** The colour an example gives to a name that the part does not name. */
const HUE = {
  good: 'green',
  quick: 'green',
  bad: 'red',
  slow: 'red',
  secret: 'yellow',
  wanted: 'yellow',
};
/** What the other names get, one after the other. */
const REST = ['blue', 'purple', 'teal', 'green', 'red', 'yellow'];

/** An example is either one expression or some lines of a film. */
function bodyOf(example) {
  if (/^\s*(const|let|show|say)\b/.test(example)) return example;
  return `const it = ${example};\nshow(...(it.ends ? [row(...it.ends), it] : [it]));`;
}

/** The colours that the film of an example has to declare: those of the part, and what else is a colour in it. */
export function coloursOf({ example, colours: named }) {
  const colours = { ...named };
  for (const [, used] of example.matchAll(/(?:\bas: |\.as\()'(\w+)'/g)) {
    colours[used] ??= HUE[used] ?? REST[Object.keys(colours).length % REST.length];
  }
  return colours;
}

/**
 * The text of the film file.
 * @param part { name, example, colours }
 * @param names what a film can import
 */
export function exampleFilm(part, names) {
  const { name, example } = part;
  const colours = coloursOf(part);
  return `import { ${names.join(', ')} } from '${NAME}';\nexport default film('${name}', { colours: ${JSON.stringify(colours)} }, () => {\n${bodyOf(example)}\n});\n`;
}
