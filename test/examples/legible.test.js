// Words can be read on a small screen, and none leaves the frame.
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { problemsOf } from '../support/build.js';
import { exampleNames, loadExample } from '../support/examples.js';
import { momentsBetween, textsAt } from '../support/probe.js';

const LEAST_PX = 30;
const FRAME = { left: 30, right: 1890, top: 20, bottom: 1060 };

/** What is sent grows from nothing as it sets out, so its words are small for a moment. */
const SENDS = ['graph', 'link', 'sequence', 'terminal', 'tls'];

for (const name of exampleNames('parts').filter((part) => !SENDS.includes(part)))
  test(`examples: parts/${name} has no word under ${LEAST_PX} px and none outside the frame`, async () => {
    const film = (await loadExample(`parts/${name}`)).build();
    same(problemsOf(film), []);
    for (const t of momentsBetween(0.2, film.duration, 0.7))
      for (const { text, alpha, size, x0, x1, y0, y1 } of textsAt(film, t)) {
        if (alpha < 0.9 || !text.trim()) continue;
        ok(size >= LEAST_PX, `"${text}" is ${size.toFixed(0)} px at ${t.toFixed(1)} s`);
        const isInside = x0 > FRAME.left && x1 < FRAME.right && y0 > FRAME.top && y1 < FRAME.bottom;
        ok(isInside, `"${text}" leaves the frame at ${t.toFixed(1)} s`);
      }
  });
