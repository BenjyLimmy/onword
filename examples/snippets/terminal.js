import { film, say, show, terminal } from 'onword';

export default film('A command', () => {
  const shell = terminal('shell');
  show(shell);

  say`Ask git ${() => shell.run('git status -s', ' M notes.md\n?? draft.md')}what changed.`;
  say`One file is new, ${() => shell.mark('?? draft.md')}and git does not track it yet.`;
});
