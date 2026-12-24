// sequence: the map of machines becomes lanes, and comes back.
import { add, box, col, film, icon, link, row, say, sequence, show, text } from 'onword';

export default film(
  'A visit, message by message',
  { colours: { asked: 'blue', secret: 'yellow', wrong: 'red', good: 'green' } },
  () => {
    const browser = box('browser', { icon: 'browser' });
    const proxy = box('proxy', { icon: 'shield' });
    const server = box('server', { icon: 'server' });
    const map = row(browser);
    const wire = link(browser, proxy, server);
    show(map);
    say`Your browser visits ${() => map.add(server)}a server.`;
    say`Between them ${() => {
      map.add(proxy, { before: server });
      add(wire);
    }}stands a proxy. What one says to the other ${() => wire.send('hello', { as: 'asked' })}goes through it, and it passes everything on.`;

    const talk = sequence([browser, proxy, server]);
    say`Now watch them ${() => show(talk)}over time: every machine gets a lane, and time runs down.`;
    say`The browser ${() => talk.message(browser, proxy, 'hello', { as: 'asked' })}says hello. ${() => talk.message(proxy, server, 'hello')}The proxy passes it on. ${() => talk.message(server, browser, 'certificate', { back: true })}The server answers past it.`;
    say`The proxy ${() => talk.note(proxy, 'cannot read this')}sees that something passes, ${() => talk.message(browser, server, '', { locked: true, as: 'good' })}but from here it is locked.`;
    say`Sometimes ${() => talk.message(server, browser, 'page', { as: 'wrong', lost: true })}an answer gets lost, and the browser waits for nothing. ${() => talk.message(browser, server, 'again')}So after a while it asks the server again.`;

    const next = sequence([browser, proxy, server]);
    const key = icon('key', { as: 'secret' });
    say`The next visit ${() => show(next)}starts with empty lanes. ${() => browser.hold(key)}This time the browser has a key.`;
    const page = col(text('welcome'), text('your orders'), {
      label: 'page',
      align: 'start',
      gap: 'near',
    });
    say`It asks ${() => next.message(browser, server, 'GET /orders', { as: 'asked' })}for the list of all its orders. This time ${() => next.reply(page)}the whole page comes back.`;
    say`And when the lanes close again, ${() => show(row(col(browser, page), proxy, server), wire)}the page stays open in the browser.`;
  },
);
