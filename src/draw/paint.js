// Draws a display list on a 2D canvas.
import { failUnknown } from './arguments.js';
import { resolve } from './colour.js';
import { boxAround } from './display-list.js';
import { paintIcon } from './paint-icon.js';
import { paintCircle, paintPath, paintRect } from './paint-shapes.js';
import { paintText } from './paint-text.js';
import { themes } from './theme.js';

const layers = [];

function layerAt(depth, w, h) {
  const l = layers[depth];
  if (l && l.canvas.width === w && l.canvas.height === h) return l;
  const fresh = new OffscreenCanvas(w, h).getContext('2d');
  setDefaults(fresh);
  layers[depth] = fresh;
  return fresh;
}

function setDefaults(ctx) {
  ctx.textRendering = 'geometricPrecision';
  ctx.fontKerning = 'normal';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
}

/**
 * Draws a list. theme: 'paper' | 'night'. scale: canvas px per frame px. ground: false leaves the
 * canvas as it is. from: the point of the frame that lies in the corner of the canvas.
 * The same list, theme and scale give the same pixels.
 */
export function paint(
  ctx,
  list,
  { theme = 'paper', scale = 1, ground = true, from = [0, 0] } = {},
) {
  const T = themes[theme] ?? failUnknown('theme', theme, Object.keys(themes));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  setDefaults(ctx);
  ctx.globalAlpha = 1;
  if (ground) {
    ctx.fillStyle = resolve('ground', T.colours, 0);
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  ctx.setTransform(scale, 0, 0, scale, -from[0] * scale, -from[1] * scale);
  paintList(ctx, list, { T, colours: T.colours, quiet: 0, depth: 0 });
  ctx.restore();
}

const PAINT = {
  r: paintRect,
  c: paintCircle,
  p: paintPath,
  t: paintText,
  h: paintText,
  i: paintIcon,
  g: paintGroup,
  k: paintClip,
};

function paintList(ctx, list, env) {
  const col = (name) => resolve(name, env.colours, env.quiet);
  for (const c of list) (PAINT[c[0]] ?? failUnknown('command', c[0]))(ctx, c, col, env);
}

function paintClip(ctx, [, x, y, w, h, r, inner], _, env) {
  ctx.save();
  ctx.beginPath();
  if (r) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  else ctx.rect(x, y, w, h);
  ctx.clip();
  paintList(ctx, inner, env);
  ctx.restore();
}

function paintGroup(ctx, c, _, env) {
  const [, x, y, s, rot, cx, cy, alpha, quiet, scope, , inner] = c;
  const e = { ...env };
  if (quiet >= 0) e.quiet = quiet;
  if (scope) e.colours = env.T[scope] ?? failUnknown('scope', scope);
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot * Math.PI * 2);
  if (s !== 1) ctx.scale(s, s);
  if (cx || cy) ctx.translate(-cx, -cy);
  if (alpha === 1) paintList(ctx, inner, e);
  else if (carriesAlpha(inner)) {
    ctx.globalAlpha *= alpha;
    paintList(ctx, inner, e);
  } else paintFaded(ctx, c, e);
  ctx.restore();
}

function paintFaded(ctx, [, , , , , , , alpha, , , box, inner], env) {
  const m = ctx.getTransform();
  const { width, height } = ctx.canvas;
  const layer = layerAt(env.depth, width, height);
  const around = boxAround([m.a, m.b, m.c, m.d, m.e, m.f], box);
  const x = Math.max(0, Math.floor(Math.min(width, around[0])) - 4);
  const y = Math.max(0, Math.floor(Math.min(height, around[1])) - 4);
  const w = Math.min(width, Math.ceil(Math.max(0, around[2])) + 4) - x;
  const h = Math.min(height, Math.ceil(Math.max(0, around[3])) + 4) - y;
  if (!(w > 0 && h > 0)) return;
  layer.save();
  layer.setTransform(1, 0, 0, 1, 0, 0);
  layer.clearRect(x, y, w, h);
  layer.setTransform(m);
  layer.globalAlpha = 1;
  paintList(layer, inner, { ...env, depth: env.depth + 1 });
  layer.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha *= alpha;
  ctx.drawImage(layer.canvas, x, y, w, h, x, y, w, h);
}

/** One shape with one paint carries the alpha itself; anything else goes through a layer. */
function carriesAlpha(list) {
  if (list.length !== 1) return false;
  const [c] = list;
  if (c[0] === 't') return c[8] === 1 && !c[6].startsWith('math');
  const fill = { r: 6, c: 4, p: 2 }[c[0]];
  return fill !== undefined && !(c[fill] && c[fill + 1]);
}
