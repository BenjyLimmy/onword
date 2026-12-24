// terminal: every verb, the way a film uses them.
import { box, film, focus, link, row, say, show, terminal } from 'onword';

export default film(
  'What the cluster says',
  { colours: { good: ['green', '1/1'], bad: ['red', '0/1'] } },
  () => {
    const t = terminal('laptop');
    show(t);
    say`Ask the cluster ${() =>
      t.run('kubectl get pods', [
        ['NAME', 'READY', 'AGE'],
        ['web-1', '1/1', '4d'],
        ['web-2', '0/1', '3s'],
        ['web-3', '1/1', '4d'],
      ])}what is running, and it answers with a table.`;
    say`Three copies. ${() => t.mark('web-2')}The second one ${() => t.mark('0/1')}is not ready yet.`;
    say`So look at ${() => t.run('kubectl logs web-2 --follow')}what it says while it starts. ${() => t.print('reading the config')}First it reads its config. ${() => {
      t.print('connecting to the database');
      t.print(['connected', 'listening on 8080']);
    }}Then it connects, and listens.`;
    say`Ask again, ${() =>
      t.run('kubectl get pods', [
        ['NAME', 'READY', 'AGE'],
        ['web-1', '1/1', '4d'],
        ['web-2', '1/1', '9s'],
        ['web-3', '1/1', '4d'],
      ])}and the same line has ${() => focus(t.at('web-2'))}changed.`;

    const log = terminal('web-2');
    const user = box('visitor', { icon: 'person' });
    const asks = link(user, log);
    const visit = row(user);
    say`Now ${() => show(visit)}somebody visits. ${() => {
      visit.add(log);
      asks.send('GET /');
      log.print('GET /  200');
    }}Every visit leaves one line in the log. ${() => {
      asks.send('GET /cart');
      log.print('GET /cart  200').as('good');
    }}And another.`;
  },
);
