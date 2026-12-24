// The outlines of an SVG path as steps of the pen: 0 move, 1 line, 2 curve, 3 close.
import { test } from 'node:test';
import { parse } from '../../src/draw/index.js';
import { same } from '../support/assert.js';

test('path: a smooth curve leaves in the direction in which the curve before it arrived', () => {
  const curve = [2, 1, 2, 3, 4, 5, 5];
  same(parse('M0 0C1 2 3 4 5 5S8 9 10 10'), [0, 0, 0, ...curve, 2, 7, 6, 8, 9, 10, 10]);
  same(parse('M0 0c1 2 3 4 5 5s3 4 5 5'), parse('M0 0C1 2 3 4 5 5S8 9 10 10'));
});

test('path: after a line a smooth curve leaves towards its second point', () => {
  same(parse('M0 0L4 4S8 9 10 10'), [0, 0, 0, 1, 4, 4, 2, 4, 4, 8, 9, 10, 10]);
});
