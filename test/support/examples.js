import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { load } from './build.js';

const FOLDER = new URL('../../examples/', import.meta.url);

/** A film that is no example: every rule of time and layout once. */
export const RULES = '../test/fixtures/rules';

/** Every film in a folder of examples/, those of its subfolders too, without the ending: 'pod', 'parts/list'. */
export const exampleNames = (folder = '.') =>
  readdirSync(new URL(`${folder}/`, FOLDER), { recursive: true })
    .filter((file) => file.endsWith('.js'))
    .map((file) => file.slice(0, -'.js'.length))
    .sort();

/** The examples, and the film of the rules: what holds for the drawing of any film is tested on all of them. */
export const filmNames = () => [...exampleNames(), RULES];

export const exampleFile = (name) => fileURLToPath(new URL(`${name}.js`, FOLDER));

export const loadExample = (name) => load(exampleFile(name));
