import {
  ask,
  box,
  cells,
  col,
  film,
  focus,
  formula,
  histogram,
  number,
  row,
  say,
  show,
  value,
} from 'onword';

export default film(
  'Why most page loads wait for one slow server',
  { colours: { quick: 'blue', slow: 'red' } },
  () => {
    const server = box('server', { icon: 'server' });
    const times = histogram({
      from: 0,
      to: 1000,
      unit: 'ms',
      label: 'a hundred answers',
      counts: true,
    });
    show(server);
    say`This server ${() => show(row(server, times))}usually answers in ten milliseconds.`;
    say`Out of a hundred answers, ${() => times.drop(10, 99).as('quick')}ninety-nine are quick, and ${() => times.drop(1000, 1).as('slow')}one takes a whole second.`;
    say`That rare slow end is ${() => times.span(700, 1000, 'the tail', { as: 'slow' })}called the tail.`;
    ask`Who would notice one in a hundred?`;

    const page = cells(1, { columns: 10, label: 'one page' });
    const clock = number(10, { unit: 'ms' });
    const load = row(page);
    say`Everybody, once ${() => show(load)}a page needs ${() => page.to(100)}a hundred servers.`;
    say`Each square ${() => page.at(1).fill({ as: 'quick' })}is one server. ${() => page.fill(99, { as: 'quick' })}The page waits for the last of them.`;
    say`This time ${() => {
      page.at(100).fill({ as: 'quick' });
      load.add(clock);
    }}every answer is quick, and so is the page.`;
    say`${() => {
      page.empty();
      clock.to(0);
    }}Load it again. ${() => {
      page.fill(100, { as: 'quick', order: 'scatter', except: 47 });
      clock.to(10);
    }}Ninety-nine are back.`;
    say`One is not, ${() => page.at(47).mark()}and the page waits ${() => {
      page.at(47).fill({ as: 'slow' });
      clock.to(1000);
    }}a whole second for it.`;
    ask`How often does that happen?`;

    const k = value(0);
    const eq = formula('0.99^k', { k });
    const chance = number(() => 100 * 0.99 ** k.now, {
      unit: '%',
      digits: 0,
      label: 'of the pages are quick',
    });
    const odds = col();
    say`Count ${() => {
      page.empty();
      page.fill(k, { as: 'quick' });
      show(row(page, odds));
    }}the good loads. ${() => {
      k.to(1);
      odds.add(chance);
    }}One server is quick ninety-nine percent of the time.`;
    say`${() => {
      k.to(2);
      odds.add(eq, { before: chance });
    }}Two at once are quick a little less often: ninety-nine percent of ninety-nine percent.`;
    say`Every extra server ${() => k.to(100)}multiplies by the same number, and the chance keeps shrinking, all the way to a hundred.`;
    say`Only ${() => {
      chance.mark();
      eq.to('0.99^k = 0.37', { k });
    }}thirty-seven percent is left.`;

    const loads = histogram({
      from: 0,
      to: 1000,
      unit: 'ms',
      label: 'a hundred page loads',
      counts: true,
    });
    say`Now a hundred page loads. ${() => show(col(times, loads))}Thirty-seven of them ${() => loads.drop(10, 37).as('quick')}are quick, and sixty-three ${() => loads.drop(1000, 63).as('slow')}wait for somebody slow.`;
    say`So the rare case of one server ${() => loads.span(700, 1000, 'the normal case', { as: 'slow' })}is the normal case of a page.`;
    ask`So we need ${() => loads.at(1000).mark()}faster servers?`;
    say`Steadier ones. ${() => {
      times.at(10).out();
      loads.at(10).out();
    }}Ten milliseconds was never the problem. ${() => focus(times.at(1000), loads.at(1000))}The tail is.`;
  },
);
