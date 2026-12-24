import { box, film, link, row, say, show } from 'onword';

export default film('A page', { colours: { request: 'blue', page: 'green' } }, () => {
  const browser = box('browser', { icon: 'browser' });
  const server = box('server', { icon: 'server' });
  const wire = link(browser, server);
  show(row(browser, server), wire);

  say`The browser ${() => wire.send('GET /', { as: 'request' })}asks for a page.`;
  say`The server ${() => wire.reply('200 OK', { as: 'page' })}sends it back.`;
});
