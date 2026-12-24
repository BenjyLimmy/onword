// When a film is not made: what is wrong with it is printed, and the command ends.
import { readFile } from 'node:fs/promises';
import { Stop } from '../../system/index.js';
import { reportLeft, reportProblems } from '../report.js';

/** The remarks on the pace are for `check`. */
export const withoutRemarks = (found) => ({
  ...found,
  findings: found.findings.filter((f) => f.refuses),
});

/** Ends the command with `why` when anything refuses the film. */
export async function refuseFor(found, full, why) {
  const problems = reportProblems(found, await readFile(full, 'utf8'));
  if (!problems.length) return;
  let left;
  reportLeft(problems, '', {
    say(line) {
      left = line;
    },
  });
  throw new Stop(`${why}\n${left}`, 1);
}
