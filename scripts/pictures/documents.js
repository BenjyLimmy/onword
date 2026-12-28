// Writes the code blocks of README.md and the parts of docs/reference.md.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { MORE } from '../../src/cli/parts-help.js';
import { Stop } from '../../src/system/index.js';
import { marked } from './markdown.js';
import { PARTS } from './shots.js';
import { parts, ROOT } from './sources.js';

export const README = path.join(ROOT, 'README.md');
export const REFERENCE = path.join(ROOT, 'docs', 'reference.md');

/** In README.md: the comment that names a file, and the code block behind it. */
export const CODE = /(<!-- (examples\/\S+\.js) -->\n```js\n)([\s\S]*?)(```\n)/g;
/** In docs/reference.md: everything between these two comments. */
export const WRITTEN = /(<!-- written by scripts\/pictures\.js -->\n)([\s\S]*)(<!-- end -->\n)/;

const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');

/** Where `npm run` looks: a clone may use what a folder above it has installed. */
function binsAbove(folder) {
  const own = path.join(folder, 'node_modules', '.bin');
  const up = path.dirname(folder);
  return up === folder ? [own] : [own, ...binsAbove(up)];
}

/** Formatted like every other file here. */
export function formatted(code, root = ROOT) {
  const { error, status, stdout, stderr } = spawnSync(
    'biome',
    ['format', '--stdin-file-path=example.js'],
    {
      input: code,
      encoding: 'utf8',
      cwd: root,
      env: { ...process.env, PATH: [...binsAbove(root), process.env.PATH].join(path.delimiter) },
    },
  );
  if (error?.code === 'ENOENT') throw new Stop('biome is missing: npm install');
  if (error || status) throw new Error(`biome failed: ${error?.message ?? stderr}`);
  return stdout;
}

const picture = (name) => `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/${name}-dark.webp">
  <img src="media/parts/${name}-light.webp" alt="What the example of ${name} draws" width="640">
</picture>`;

/** What a part says of itself, as markdown. Behind the pen of a drawing comes the list of what it takes. */
export function textOf(name) {
  const lines = parts
    .get(name)
    .doc.split('\n')
    .map((line) => marked(line.trim()));
  if (['board', 'custom'].includes(name)) lines.push(`\`\`\`text\n${MORE[name]()}\n\`\`\``);
  return lines.join('\n\n');
}

function section(name) {
  const example = `\`\`\`js\n${formatted(parts.get(name).example)}\`\`\``;
  return [`### ${name}`, textOf(name), example, picture(name)].join('\n\n');
}

function reference() {
  const groups = Object.entries(PARTS).map(([title, group]) =>
    [`## ${title}`, ...Object.keys(group).map(section)].join('\n\n'),
  );
  return `\n${groups.join('\n\n')}\n\n`;
}

/** @returns {string[]} the files that changed */
export function writeDocuments() {
  const texts = {
    [README]: (old) => old.replace(CODE, (_, open, file, _old, close) => open + read(file) + close),
    [REFERENCE]: (old) =>
      old.replace(WRITTEN, (_, open, _old, close) => open + reference() + close),
  };
  return Object.entries(texts).flatMap(([file, change]) => {
    const old = readFileSync(file, 'utf8');
    const fresh = change(old);
    if (fresh === old) return [];
    writeFileSync(file, fresh);
    return [path.relative(ROOT, file)];
  });
}
