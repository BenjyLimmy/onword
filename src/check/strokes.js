// The strokes of a display list as lines of points on the stage.
const MOVE = 0;
const LINE = 1;
const CURVE = 2;
const NUMBERS = [3, 3, 7, 1]; // per command of a path: move, line, curve, close
const PIECES = 6; // of a curve
const STILL = [1, 0, 0, 1, 0, 0]; // the transformation that changes nothing
const EVERYWHERE = [-Infinity, -Infinity, Infinity, Infinity];

const moved = ([a, b, c, d, e, f], x, y) => [a * x + c * y + e, b * x + d * y + f];

/** The points of a curve behind its first one. */
function curvePoints(from, first, second, to) {
  return Array.from({ length: PIECES }, (_, i) => {
    const u = (i + 1) / PIECES;
    const v = 1 - u;
    return [0, 1].map(
      (axis) =>
        v ** 3 * from[axis] +
        3 * v * v * u * first[axis] +
        3 * v * u * u * second[axis] +
        u ** 3 * to[axis],
    );
  });
}

/** The lines of a path: a new one begins at every move. */
function pathLines(path, matrix) {
  const lines = [];
  let line = [];
  const at = (i) => moved(matrix, path[i], path[i + 1]);
  for (let i = 0; i < path.length; i += NUMBERS[path[i]]) {
    const command = path[i];
    if (command === MOVE) {
      lines.push(line);
      line = [at(i + 1)];
    } else if (command === LINE) {
      line.push(at(i + 1));
    } else if (command === CURVE) {
      line.push(...curvePoints(line.at(-1), at(i + 1), at(i + 3), at(i + 5)));
    }
  }
  lines.push(line);
  return lines.filter((l) => l.length > 1);
}

/** The window of a clip inside the one it stands in: [x0, y0, x1, y1]. */
function clipped(window, [, x, y, w, h], matrix) {
  const [ax, ay] = moved(matrix, x, y);
  const [bx, by] = moved(matrix, x + w, y + h);
  const [x0, y0, x1, y1] = window ?? EVERYWHERE;
  return [
    Math.max(x0, Math.min(ax, bx)),
    Math.max(y0, Math.min(ay, by)),
    Math.min(x1, Math.max(ax, bx)),
    Math.min(y1, Math.max(ay, by)),
  ];
}

/** The transformation of a group inside the one it stands in: shifted, scaled, and turned round its own middle. */
function grouped(matrix, [, x, y, scale, turn, middleX, middleY]) {
  const cos = Math.cos(turn * Math.PI * 2) * scale;
  const sin = Math.sin(turn * Math.PI * 2) * scale;
  const [a, b, c, d] = matrix;
  const shift = [x - cos * middleX + sin * middleY, y - sin * middleX - cos * middleY];
  return [
    a * cos + c * sin,
    b * cos + d * sin,
    -a * sin + c * cos,
    -b * sin + d * cos,
    ...moved(matrix, ...shift),
  ];
}

/** @returns {{ points: number[][], alpha: number, cut: number[] | undefined }[]} cut: the window outside which it is not drawn */
export function strokes(list, cut, matrix = STILL, alpha = 1) {
  return list.flatMap((command) => {
    const [letter, path, fill, stroke] = command;
    if (letter === 'p') {
      return stroke && !fill
        ? pathLines(path, matrix).map((points) => ({ points, alpha, cut }))
        : [];
    }
    if (letter === 'k') return strokes(command[6], clipped(cut, command, matrix), matrix, alpha);
    if (letter === 'g') {
      return strokes(command[11], cut, grouped(matrix, command), alpha * command[7]);
    }
    return [];
  });
}

/** How much of a line lies in a box, in px. */
export function lengthIn(points, [x0, y0, x1, y1]) {
  let sum = 0;
  for (const [i, [bx, by]] of points.entries()) {
    if (!i) continue;
    const [ax, ay] = points[i - 1];
    const dx = bx - ax;
    const dy = by - ay;
    const [from, to] = shareBetween([
      [dx, x0 - ax, x1 - ax],
      [dy, y0 - ay, y1 - ay],
    ]);
    if (to > from) sum += (to - from) * Math.hypot(dx, dy);
  }
  return sum;
}

/** From where to where, 0 to 1, a straight piece is between two borders on each axis: [its length there, low, high]. */
function shareBetween(axes) {
  let from = 0;
  let to = 1;
  for (const [d, low, high] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (low > 0 || high < 0) to = -1;
      continue;
    }
    from = Math.max(from, Math.min(low / d, high / d));
    to = Math.min(to, Math.max(low / d, high / d));
  }
  return [from, to];
}
