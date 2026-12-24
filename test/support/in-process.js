// Runs a command in this process, with its output kept.
import './own-cache.js';

/** Runs one command. @returns {Promise<{ code: number, out: string }>} the exit code, and what was printed */
export async function command(...words) {
  const { main } = await import('../../src/cli/main.js');
  const { log, error } = console;
  const printed = [];
  console.log = (text) => printed.push(text);
  console.error = (text) => printed.push(text);
  try {
    return { code: await main(words), out: printed.join('\n') };
  } finally {
    Object.assign(console, { log, error });
  }
}
