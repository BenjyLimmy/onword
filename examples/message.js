import { add, box, film, link, say, show } from 'onword';

export default film('A page', { colours: { request: 'blue', page: 'green' } }, () => {
  const browser = box('browser', { icon: 'browser' });
  const server = box('server', { icon: 'server' });
  const wire = link(browser, server);
  show(browser);

  say`Your browser needs a page. ${() => add(server, wire)}A server has it.`;
  say`The browser ${() => wire.send('GET /', { as: 'request' })}asks for the page.`;
  say`The server ${() => wire.reply('200 OK', { as: 'page' })}sends it back.`;
});
