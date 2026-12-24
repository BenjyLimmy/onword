// The title of a window that is called after the command it runs.

import { problem } from '../../part/index.js';

/** Programs whose second word says what they do. */
const PROGRAMS_WITH_SUBCOMMAND =
  /^(git|kubectl|docker|helm|npm|pnpm|yarn|brew|cargo|go|systemctl|terraform|argocd|aws|gh|glab|pip|apt)$/;

/** Problem: the author called the window after another command than the one it runs. */
export function tellWrongName(node, cmd) {
  const { label } = node.now;
  const [program] = cmd.trim().split(/\s+/);
  const [first, second] = label.trim().split(/\s+/);
  const namesCommand = PROGRAMS_WITH_SUBCOMMAND.test(first) || first === program;
  if (!namesCommand || second === undefined || cmd.startsWith(label) || node.told) return;
  node.told = true;
  problem(
    `the window is called "${label}" and runs "${cmd}"`,
    'leave the title out, the window is then called after its command; or give it the name of the machine',
  );
}

/** The program, with its second word when that says what it does. */
export function titleFor(cmd) {
  const [program, word] = cmd.trim().split(/\s+/);
  const hasSubcommand = PROGRAMS_WITH_SUBCOMMAND.test(program) && /^[a-z][a-z-]*$/.test(word ?? '');
  return { program, title: hasSubcommand ? `${program} ${word}` : program };
}
