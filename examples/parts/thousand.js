import { cells, film, number, row, say, show } from 'onword';
export default film('One in a thousand', { colours: { broken: 'red', fine: 'green' } }, () => {
  const ten = Array.from({ length: 10 }, (_, i) => 500 + i);
  const all = cells(1000, { label: 'a thousand requests' });
  const n = number(0, { unit: 'fail', size: 'l', as: 'broken' });
  show(row(all, n));
  say`Here are a thousand requests. ${() => all.fill(1000, { as: 'fine', order: 'scatter', except: ten })}Nearly all of them come back at once.`;
  say`Ten ${() => {
    all.at([500, 509]).as('broken');
    n.to(10);
  }}of them do not, and you will not see that in an average.`;
  const a = cells(1, { label: 'before', as: 'fine' });
  const b = cells(9, { label: 'after', as: 'broken' });
  const c = cells(4, { size: 's', label: 'small' });
  show(row(a, b, c));
  say`One square ${() => b.fill()}grows to nine, ${() => b.keep([4, 6])}and three of them stay, ${() => b.at(1).out()}one of them pale.`;
});
