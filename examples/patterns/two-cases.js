// When the same thing happens to two arrangements, side by side, and they end differently.
import { col, film, list, row, say, show } from 'onword';

export default film('One line or two', { colours: { slow: 'red', waits: 'yellow' } }, () => {
  const shop = (label, ...lines) => {
    const tills = [1, 2].map((i) => list([], { label: `till ${i}`, capacity: 1, size: 'm' }));
    const queues = lines.map((names) => list(names, { capacity: 5, size: 'm' }));
    return { tills, queues, all: col(row(...tills), row(...queues), { label }) };
  };
  const one = shop('one line for both', ['Ann', 'Ben', 'Cleo', 'Dan', 'Eva']);
  const two = shop('a line for each', ['Ann', 'Cleo', 'Eva'], ['Ben', 'Dan']);
  const first = () => {
    for (const { tills, queues } of [one, two]) tills[0].push(queues[0].shift(), { as: 'slow' });
  };
  const next = () => {
    // whoever is at till 2 leaves, and the first in its line comes
    for (const [till, line] of [
      [one.tills[1], one.queues[0]],
      [two.tills[1], two.queues[1]],
    ]) {
      if (till.kids.length) till.shift();
      if (line.kids.length) till.push(line.shift());
    }
  };
  const both = row(one.all);
  show(both);
  say`This shop has two tills, and one line for both.`;
  say`This one ${() => both.add(two.all)}has a line for each till, and the same five people. ${first}Ann is first, and it takes half an hour.`;
  say`${next}Ben goes to the other till. ${next}Then Cleo here, and Dan there.`;
  say`With one line for both, ${next}everybody ${next}gets past Ann.`;
  say`With a line for each, ${() => two.queues[0].at([1, 2]).as('waits')}Cleo and Eva still stand behind Ann, ${next}and the till beside them is free.`;
});
