// Groups and windows in the display list of a pen.
import { test } from 'node:test';
import { createPen } from '../../src/draw/index.js';
import '../support/browser.js';
import { same } from '../support/assert.js';

test('pen: a group in which a window shows nothing of what is behind it is left out', () => {
  const pen = createPen();
  const behind = () => pen.rect(0, 0, 40, 40, { fill: 'blue' });
  pen.group({ alpha: 0.5 }, () => pen.clip(200, 200, 60, 60, behind));
  same(pen._.list, []);
  pen.group({ alpha: 0.5 }, () => pen.clip(20, 20, 60, 60, behind));
  same(pen._.list.length, 1);
});
