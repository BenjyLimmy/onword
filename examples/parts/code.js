// code: every verb, the way a film uses them.
import { box, code, film, focus, link, row, say, show } from 'onword';

export default film(
  'A server grows up',
  { colours: { wanted: ['yellow', 'user'], asked: 'blue' } },
  () => {
    const js = code(
      'js',
      `
    const server = listen(8080);

    server.on('request', (req) => {
      reply(200, 'hello');
    });`,
      { label: 'server.js' },
    );
    show(js);
    say`This program ${() => js.type()}answers every request with one word, and it never looks at who is asking.`;
    say`${() => js.mark(1)}It waits on a port. ${() => js.mark("reply(200, 'hello')")}Then it answers.`;
    say`Now it ${() =>
      js.to(`
    const server = listen(8080);

    server.on('request', (req) => {
      const user = users.get(req.id);
      reply(200, user.name);
    });`)}looks up the user first, and answers with their name.`;
    say`But what if ${() =>
      js.to(`
    const server = listen(8080);

    server.on('request', (req) => {
      const user = users.get(req.id);
      if (!user) {
        reply(404);
        return;
      }
      reply(200, user.name);
    });`)}nobody is found? Then it has to say so, ${() => js.mark([5, 8])}and stop there.`;

    const yaml = code('yaml', 'kind: Deployment\nspec:\n  replicas: 3', { label: 'web.yaml' });
    const ctl = box('controller', { icon: 'loop' });
    const order = row(yaml);
    const wish = yaml.at('replicas: 3');
    say`Some code is only a wish. ${() => {
      show(order);
      wish.as('wanted');
    }}This file wants three copies.`;
    say`The controller ${() => {
      order.add(ctl);
      link(wish, ctl).send('3', { as: 'wanted' });
    }}reads that number. ${() => focus(wish)}Nothing else in the file matters to it.`;
    say`${() => yaml.to('kind: Deployment\nmetadata:\n  name: web\nspec:\n  replicas: 5')}Change the file, and the wish changes with it.`;
  },
);
