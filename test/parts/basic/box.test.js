// box and icon.
import { test } from 'node:test';
import { box, col, row, say, sequence, show } from 'onword';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { overlap, placeOf } from '../../support/places.js';
import {
  drawnFor,
  middleX,
  middleY,
  momentsBetween,
  pictureSetsOut,
  placeAt,
  right,
  textsAt,
} from '../../support/probe.js';
import { seenAt, textNamed } from '../../support/screen.js';
import { toldBy } from '../../support/told.js';

/** How far the icon and these words, taken together, lie from the middle of their box. */
const offMiddle = (film, part, t, words) => {
  const own = drawnFor(film, part, t);
  const icon = own.find((item) => item.kind === 'icon');
  const contents = [icon, own.find((item) => item.text === words)];
  const middleOf = (from, to) => {
    const start = Math.min(...contents.map((item) => item[from]));
    const end = Math.max(...contents.map((item) => item[to]));
    return (start + end) / 2;
  };
  const place = placeAt(film, part, t);
  return {
    across: middleOf('x0', 'x1') - middleX(place),
    down: middleOf('y0', 'y1') - middleY(place),
  };
};

test('box: at the head of a lane its icon stands beside its name; on the way there they never cross', () => {
  const film = build(() => {
    const server = box('server', { icon: 'server' });
    const page = box('page', { icon: 'file' });
    const calls = sequence([server, page]);
    show(row(server, page));
    say`Now ${() => show(calls)}they rise and take their lanes here.`;
  });

  const lookAt = (t) => ({
    name: textNamed(film, t, 'server'),
    icon: seenAt(film, t).find((item) => item.kind === 'icon' && item.text === 'server'),
  });
  const start = pictureSetsOut(film, 0, 'they');
  const [atFirst, inHead] = [lookAt(start), lookAt(start + 2)];
  ok(atFirst.icon.y1 < atFirst.name.y0 + 4, 'not above it');
  const [icon, name] = [placeOf(inHead.icon), placeOf(inHead.name)];
  ok(right(icon) < name.x && Math.abs(middleY(icon) - middleY(name)) < 12, 'not beside it');

  for (const t of momentsBetween(start, start + 0.8, 0.04)) {
    const now = lookAt(t);
    const { across, down } = overlap(placeOf(now.name), placeOf(now.icon));
    ok(
      across < 6 || down < 12,
      `they cross at ${(t - start).toFixed(2)} s: ${across.toFixed(0)} by ${down.toFixed(0)}`,
    );
  }
});

test("box: a '?' stands in the middle beside its icon until the name comes", () => {
  let unknown;
  const film = build(() => {
    unknown = box('?', { size: 's', icon: 'server' });
    show(row(unknown, box('x')));
    say`One ${() => unknown.set({ label: 'a long name here' })}two three four five six.`;
  });
  const end = film.duration - 0.1;
  near(offMiddle(film, unknown, 0.3, '?').across, 0, 12, 'before:');
  near(offMiddle(film, unknown, end, 'a long name here').across, 0, 12, 'after:');
});

test('box: a second line that has gone leaves no empty one', () => {
  let kubelet;
  const film = build(() => {
    kubelet = box('kubelet', { icon: 'server', sub: 'mounts' });
    show(row(kubelet, box('x', { icon: 'server' })));
    say`One ${() => kubelet.set({ sub: null })}two three four five six.`;
  });
  near(offMiddle(film, kubelet, film.duration - 0.1, 'kubelet').down, 0, 14, 'up and down:');
});

test('box: { beside: true } puts the icon beside the name at size m, and the box is lower', () => {
  let usual;
  let flat;
  let sign;
  const film = build(() => {
    usual = box('kubelet', { icon: 'server', sub: 'on node 1' });
    flat = box('kubelet', { icon: 'server', sub: 'on node 1', beside: true });
    sign = flat.at('icon');
    show(col(usual, flat));
    say`One two three.`;
  });
  same(problemsOf(film), []);

  const [usualPlace, flatPlace] = [usual, flat].map((part) => placeAt(film, part, 1));
  ok(flatPlace.h < usualPlace.h * 0.72, `${flatPlace.h} against ${usualPlace.h}`);

  const iconNow = film.at(1, () => film.extent(sign));
  const icon = { ...iconNow, w: iconNow.w * iconNow.k, h: iconNow.h * iconNow.k };
  const wordsOf = (part) => drawnFor(film, part, 1).filter((item) => item.kind === 'text');
  const [name, sub, ...others] = wordsOf(flat);
  ok(
    others.length === 0 && name.x0 >= right(icon) + 4 && sub.x0 >= right(icon) + 4,
    'the words do not stand right of the icon',
  );
  near(name.x0, sub.x0, 1);
  near(middleY(icon), middleY(flatPlace) - 5, 8);
  same(name.size, wordsOf(usual)[0].size);
});

test('icon: a name people use finds its icon', () => {
  const film = build(() => {
    show(box('x', { icon: 'container' }));
    say`one`;
  });
  same(toldBy(film), []);
});

test('box: its words and its icon are pieces', () => {
  let web;
  build(() => {
    web = box('web', { icon: 'cube', sub: 'Running' });
    show(web);
    say`One ${() => web.mark('Running')}two three.`;
  });
  for (const key of ['web', 'Running', 'icon', 'label', 'sub']) ok(!web.at(key).isNothing, key);
});

test('box: another word moves neither the icon nor the word that stays', () => {
  let web;
  const film = build(() => {
    web = box('web', { icon: 'cube', sub: 'Running', size: 's' });
    show(web);
    say`One ${() => web.set({ sub: 'busy' })}two three four five six.`;
  });
  const iconAt = (t) => placeAt(film, web.at('icon'), t).x;
  const nameAt = (t) => textNamed(film, t, 'web').x0;
  for (const t of momentsBetween(0.1, film.duration, 1 / 30)) {
    near(iconAt(t), iconAt(0.1), 0.5, `icon at ${t}`);
    near(nameAt(t), nameAt(0.1), 0.5, `name at ${t}`);
  }
});

test('boxes of one kind in one picture have one width and one height', () => {
  let services;
  const film = build(() => {
    services = ['web', 'orders', 'accounts'].map((sub) => box('Service', { sub }));
    const [web, orders, accounts] = services;
    show(row(col(web, orders), accounts));
    say`One two.`;
  });
  const [web, orders, accounts] = services.map((service) => placeAt(film, service, 0));
  near(web.w, orders.w, 0.1);
  near(web.w, accounts.w, 0.1);
  near(web.x, orders.x, 0.1);
  near(web.h, accounts.h, 0.1);
});

test('box: while it fades with the old picture its icon and words stay where they stood', () => {
  const film = build(() => {
    const web = box('web', { icon: 'cube', sub: 'Running' });
    show(row(web, box('shop')));
    say`One ${() => web.set({ sub: 'busy' })}two three four five. Six ${() => show(box('new'))}seven eight nine ten.`;
  });
  const leftOfBusy = (t) => textsAt(film, t).find((item) => item.text === 'busy')?.x0;
  const change = film.pictures[1].t;
  const before = leftOfBusy(change - 0.05);
  ok(before > 0, 'it is not there before');
  for (const late of [0.05, 0.1, 0.2]) {
    const now = leftOfBusy(change + late);
    if (now !== undefined) near(now, before, 0.5, `${late} s after`);
  }
});
