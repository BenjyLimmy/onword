// Every verb of a link: what is sent along it, how it goes round things, and what happens when it breaks.
import { add, box, cells, col, film, link, row, say, show } from 'onword';

export default film(
  'Ways between things',
  { colours: { ask: 'blue', answer: 'green', failed: 'red' } },
  () => {
    const shop = box('shop', { icon: 'package' });
    const queue = box('queue', { icon: 'queue' });
    const bank = box('bank', { icon: 'database' });
    const there = link(shop, bank, { label: 'asks', as: 'ask' });
    const back = link(bank, shop, { label: 'answers', as: 'answer' });
    show(row(shop, bank), there, back);
    say`A shop asks ${() => there.send('paid?', { as: 'ask' })}its bank. The bank ${() => back.send('yes', { as: 'answer' })}answers on a line of its own.`;
    say`Now a queue ${() => show(row(shop, queue, bank))}comes between them, and the old lines go round it. ${() => add(link(shop, queue), link(queue, bank))}New ones lead to the queue and on to the bank.`;
    say`The bank ${() => add(link(bank, bank, { label: 'checks itself' }))}also talks to itself.`;
    const a = box('api', { size: 's' });
    const b = box('jobs', { size: 's' });
    const c = box('files', { size: 's' });
    const all = cells(6, { columns: 3, label: 'disks' });
    const one = link(a, b);
    const wide = link(a, c, { label: 'reads' });
    const disk = link(c, all.at(4), { dashed: true });
    const chain = link(b, c, all.at(3), { as: 'ask' });
    const programs = col(a);
    const wider = row(programs, c);
    say`Another program, the api, ${() => {
      show(wider);
      add(wide);
    }}reads files. ${() => {
      wider.add(all);
      add(disk);
    }}These lie on disks. ${() => {
      programs.add(b);
      add(one);
    }}Below the api run its jobs, and every line meets a thing at a right angle.`;
    say`One link ${() => chain.send('job', { as: 'ask' })}may go through a thing and on to the next: from the jobs, through the files, to a disk.`;
    say`When a line ${() => wide.cut()}breaks, what is sent ${() => wide.send('file 7', { as: 'failed' })}never arrives. ${() => wide.mend()}Once it is mended, ${() => wide.send('file 7')}the file gets through.`;
    say`Not everything does. One job ${() => one.send('job 8', { as: 'failed', refused: true })}is refused at the door, and another ${() => one.send('job 9', { as: 'failed', lost: true })}is lost on its way.`;
  },
);
