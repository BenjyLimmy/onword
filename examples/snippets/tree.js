import { film, say, show, tree } from 'onword';

export default film('A folder', { colours: { folder: 'yellow' } }, () => {
  const files = tree('src', ['index.js', tree('parts', ['box.js', 'link.js'])]);
  show(files);

  say`A folder holds files, ${() => files.at('parts').as('folder')}and other folders.`;
});
