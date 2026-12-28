// Loaded before the program: the author goes on with a film while it is made. Behind the stage TEST_CHANGED_AFTER the file TEST_CHANGED has the text TEST_CHANGED_TO.
import { writeFileSync } from 'node:fs';

const { TEST_CHANGED: file, TEST_CHANGED_AFTER: stage, TEST_CHANGED_TO: text } = process.env;
const { log } = console;

console.log = (line) => {
  log(line);
  if (String(line).startsWith(stage)) writeFileSync(file, text);
};
