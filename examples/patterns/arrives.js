// When something is asked for, comes and stays, and later one thing stops another: how it arrives says which it is.
import { add, box, film, link, row, say, show } from 'onword';

export default film(
  'An app comes, and is stopped',
  { colours: { app: 'green', blow: 'red' } },
  () => {
    const [shop, system] = [box('shop'), box('system')];
    const maps = box('maps', { as: 'app', sub: 'runs' });
    const phone = row(box('clock'), { label: 'phone' });
    const way = link(phone, shop);
    const stage = row(phone, shop);
    show(stage, way);
    say`The phone ${() => way.send('maps?')}asks the shop for an app. That is only a question, so nothing in the shop changes.`;
    say`The app ${() => {
      way.reply('maps', { as: 'app' });
      phone.add(maps);
    }}comes back over the same line, and is a part of the phone from then on.`;
    say`Later it hangs, and does not listen any more. Then the system ${() => {
      stage.insert(1, system);
      add(link(system, maps)).send('stop', { as: 'blow' });
      maps.set({ state: 'ghost', sub: 'stopped' });
    }}stops it with one blow.`;
  },
);
