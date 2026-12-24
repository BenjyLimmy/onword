// text and number: written, changed, counted, tied to a value.
import { add, box, col, film, number, row, say, show, text, value } from 'onword';

export default film(
  'How much it costs to look',
  { colours: { slow: ['red', 'slow'], quick: 'green' } },
  () => {
    const title = text('Which row is ivy?', { size: 'xl' });
    const page = col(title);
    show(page);
    say`A question like this one looks harmless.`;
    const read = number(0, { unit: 'row read|rows read', size: 'xl' });
    const said = text('one row at a time');
    say`But the table ${() => {
      page.add(said);
      said.type();
    }}has no order. ${() => {
      page.setKids([read, said]);
      read.to(1000000);
    }}So the database reads every row there is, up to the very last.`;
    say`${() => said.to('one page at a time')}Even page by page, ${() => said.to('one page at a time is slow')}that is slow.`;
    say`With an index ${() => {
      read.as('quick').to(3);
      said.to('three pages');
    }}it reads three.`;
    const k = value(1);
    const chance = number(() => 100 * 0.99 ** k.now, { unit: '%', as: 'slow' });
    const servers = number(k, { unit: 'server|servers' });
    const price = number(0.5, { unit: '$' });
    say`One server ${() => show(row(box('page', { icon: 'browser' }), col(servers, chance)))}is quick ninety-nine times out of a hundred. ${() => k.to(100)}Ask a hundred of them, and it is quick once in three.`;
    say`Each question costs ${() => add(price)}half a cent. ${() => price.to(1250.75)}A year of them costs more than a thousand.`;
  },
);
