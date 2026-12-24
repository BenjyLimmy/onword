// What was laid on something else, so that only the difference is seen: whether there is much that is the same.
import { called } from '../problems.js';

/** So much of its letters must fall on the same ones below. */
const LEAST_SAME = 1 / 3;
const FEW_LETTERS = 4;

export function laidOnOthers(film) {
  for (const node of film.nodes) {
    for (const home of node.homes) {
      if (!home.on) continue;
      film.frame(home.t + home.d + 0.02);
      const { same, all } = node.fallsTogether ?? { same: 0, all: 0 };
      if (all < FEW_LETTERS || same / all >= LEAST_SAME) continue;
      film.problem(
        `${called(node, film)} lies on ${called(home.parent, film)}, and only ${same} of its ${all} letters fall on the same letter there`,
        'words behind the one that differs are pushed aside: put what differs at the end of a row, or show the two beside each other',
        node.laidAt,
        `laid ${node.id}`,
      );
    }
  }
}
