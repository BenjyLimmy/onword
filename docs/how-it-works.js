import { box, code, col, film, link, row, show } from 'onword';

export default film(
  'How onword makes a film',
  { colours: { change: ['yellow', `\${reply}`], times: 'blue', made: 'green' } },
  () => {
    const file = code('js', `say\`The server \${reply}\n  sends it back.\``, { label: 'film.js' });
    const voice = box('voice', { icon: 'person', sub: 'speaks, times each word' });
    const page = box('browser', { icon: 'browser', sub: 'lays out, checks, draws' });
    const movie = box('film.mp4', { icon: 'check', sub: 'with subtitles', as: 'made' });
    show(
      row(file, col(voice, page), movie),
      link(file, voice, { label: 'words' }),
      link(file, page, { label: 'changes', as: 'change' }),
      link(voice, page, { label: 'times', as: 'times' }),
      link(voice, movie, { label: 'sound' }),
      link(page, movie, { label: 'frames' }),
    );
  },
);
