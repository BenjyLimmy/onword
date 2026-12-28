// Draws a thing and all that stands in it.
import { badge, emptyGroup } from '../draw/index.js';
import { CAPTION, captionScale, captionSide } from '../layout/index.js';
import { PX, share, standsIn, standsOn } from '../part/index.js';
import { clock, setClock } from '../time/index.js';
import { clearness, clearPaper, keepDifferent, lyingOn, paler } from './clear-sheet.js';
import { dim, markOn, quiet, scopeOf } from './emphasis.js';
import { homeNow, inFlight, NOWHERE, sliding } from './homes.js';
import { entered, shown, veil } from './showing.js';

export function drawings(view) {
  const { film, pen } = view;

  function draw(node, alpha) {
    if (view.taken.has(node) && view.playing !== node) return;
    const { list } = pen;
    const from = list.length;
    drawAll(node, alpha);
    if (!view.playing) view.recorded.set(node, { list, from, to: list.length });
  }

  /** A drawing plays this part from here on: in this frame it is not seen in its own place. */
  function takeOver(node) {
    if (!view.isRecording) return;
    for (const one of node.nodes ?? [node]) {
      view.taken.add(one);
      const own = view.recorded.get(one);
      if (own) for (let i = own.from; i < own.to; i++) emptyGroup(own.list[i]);
    }
  }

  /** Also as a clear sheet, on its way to another thing on which it lies, or back. */
  function drawAll(node, alpha) {
    const clear = clearness(node);
    if (!clear) {
      drawWhole(node, alpha);
      return;
    }
    const from = pen.list.length;
    drawWhole(node, alpha);
    const ops = takeBack(from);
    if (clear < 1) pen.list.push(paler(structuredClone(ops), 1 - clear));
    clearPaper(ops);
    pen.list.push(...ops);
  }

  /** What was drawn from there on, taken out of the list to be drawn in another way. */
  function takeBack(from) {
    for (const [node, own] of view.recorded)
      if (own.list === pen.list && own.from >= from) view.recorded.delete(node);
    return pen.list.splice(from);
  }

  function drawWhole(node, alpha) {
    const from = pen.list.length;
    drawWithKids(node, alpha);
    for (const x of lyingOn(node)) {
      const below = pen.list.slice(from);
      const start = pen.list.length;
      drawKid(x, alphaIn(node, x, alpha));
      const ops = takeBack(start);
      x.fallsTogether = keepDifferent(ops, below);
      pen.list.push(...ops);
    }
  }

  function drawWithKids(node, alpha) {
    // it is not there yet, but some of what stands in it is
    if (alpha < 0.004) {
      if (node.ferry && clock.t < node.ferry && node.homes[0].t <= clock.t) drawKids(node, 0);
      return;
    }
    let p;
    let s;
    try {
      p = view.place(node);
      s = view.live(node);
    } catch (error) {
      film.crash(error, node.site, node.title);
      return;
    }
    if (p !== NOWHERE) {
      drawOwn(node, p, s, alpha);
      view.watch?.(node, pen.list.at(-1), alpha);
    }
    if (!node.ever.size) return;
    const window = node.def.clip?.call(node, pen, s);
    if (window) drawInWindow(node, p, window, alpha);
    else drawKids(node, alpha);
  }

  function drawOwn(node, p, s, alpha) {
    s.enter = entered(node);
    if (node.def.ownMark) s.marked = markOn(film, node);
    s.quiet = Math.max(quiet(film, node), dim(film, node), 0.7 * s.off, 0.8 * s.out);
    const group = { x: p.x, y: p.y, scale: p.k, alpha, quiet: s.quiet, scope: scopeOf(node) };
    pen.group(group, () => {
      pen.even = node.counted;
      const body = node.def.body ? node.def.body.call(node, pen, s) : [0, 0, p.w, p.h];
      if (!node.def.ownLabel && s.label) drawLabel(node, s.label, body);
      try {
        node.def.draw?.call(node, pen, s, node.home?.parent?.s);
      } catch (error) {
        film.crash(error, node.site, node.title);
      }
      if (s.state) sign(node, s);
      pen.even = false;
    });
  }

  function drawLabel(node, label, [x, y, w, h]) {
    const k = captionScale(node);
    const middle =
      captionSide(node) === 'top' ? y - CAPTION.middle * k : y + h + CAPTION.middle * k;
    // a drawing may have any colour there: a rim of the ground keeps the words readable
    const halo = standsOn(node, 'custom', 'axes', 'plane') ? 'ground' : undefined;
    const style = { size: PX.s * k, weight: 500, fill: 'muted', align: 'center', halo };
    pen.text(label, x + w / 2, middle, style);
  }

  function drawInWindow(node, p, window, alpha) {
    const w = window.w * p.k;
    const h = window.h * p.k;
    const x = p.x + window.x * p.k;
    const y = p.y + window.y * p.k;
    const outer = view.window;
    view.window = common([x, y, x + w, y + h], outer);
    pen.clip(x, y, w, h, () => drawKids(node, alpha, false));
    view.window = outer;
    drawKids(node, alpha, true);
  }

  /** `free`: only those that may (true) or may not (false) leave their parent's window. */
  function drawKids(node, whole, free) {
    const slides = []; // what slides passes over what stands
    const { words } = view;
    if (node.def.wordsLast) view.words = [];
    for (const kid of node.ever) {
      if (!isDrawnIn(node, kid, free)) continue;
      const alpha = alphaIn(node, kid, whole);
      if (!isLastWord(kid, alpha) && !putOff(kid, node, alpha, slides)) drawKid(kid, alpha);
    }
    // what is picked up passes over both
    if (slides.length > 1) slides.sort(([a], [b]) => (a.read().lift ?? 0) - (b.read().lift ?? 0));
    for (const [kid, alpha] of slides) drawKid(kid, alpha);
    if (!node.def.wordsLast) return;
    const last = view.words;
    view.words = words;
    for (const [kid, alpha] of last) drawKid(kid, alpha);
  }

  function alphaIn(node, kid, whole) {
    const home = kid.homes[homeNow(kid)];
    const there = home.ferry ? view.footing(kid, home) : whole * view.inside(node, kid);
    return there * veil(kid);
  }

  /** Words over what stands beside them: put off, as far as they are free to be. */
  function isLastWord(kid, alpha) {
    if (!kid.def.last || !view.words) return false;
    const free = kid.def.last.call(kid, pen);
    if (free > 0) view.words.push([kid, alpha * free]);
    return free >= 1;
  }

  /**
   * What travels along a line, moves or slides is drawn later in the frame, or here at once where a
   * line ends in it. Gives whether that is done.
   */
  function putOff(kid, node, alpha, slides) {
    if (kid.def.carrier && node.def.overlay)
      view.top.push([kid, alpha * shown(kid, kid.seen.at(clock.t))]);
    // what goes into a message goes with it, over all that stands
    else if (inFlight(kid) && !node.def.carrier) {
      if (holdsEnd(kid)) draw(kid, view.presence(kid));
      else view.aloft.push([kid, view.presence(kid)]);
    } else if (!sliding(kid.homes[homeNow(kid)].slot)) return false;
    else if (!node.def.layout) slides.push([kid, alpha]);
    else if (view.window || holdsEnd(kid)) return false;
    else view.aloft.push([kid, alpha * kid.seen.at(clock.t)]);
    return true;
  }

  /**
   * Whether a line that is there ends at something inside this one: then the line has to be drawn
   * over it.
   */
  const holdsEnd = (node) =>
    node.ever.size > 0 &&
    film.overlays.some(
      (link) => link.ends.some((e) => e !== node && standsIn(e, node)) && view.presence(link) > 0,
    );

  const drawKid = (kid, alpha) => draw(kid, alpha * shown(kid, kid.seen.at(clock.t)));

  /** Tick, cross or a turning ring, at the corner of a box and beside anything else. */
  function sign(node, s) {
    const [x, y] = node.def.framed ? [s.w - 10, 10] : [s.w + 36, s.h / 2];
    const own = [node.def.ownSign].flat();
    for (const kind of ['ok', 'no', 'busy']) {
      const on = own.includes(kind) ? 0 : share(s.state, kind);
      if (!on) continue;
      pen.group({ x, y, scale: 0.6 + 0.4 * on, alpha: Math.min(1, on * 2) }, () =>
        badge(pen, 0, 0, kind, { turn: s.t * 0.7, p: on, size: 48 }),
      );
    }
  }

  /** Draws a part where another one stands (a copy, a thing on its way into something else). */
  function drawAs(node, at) {
    if (node.nodes) {
      drawTogether(node, at);
      return;
    }
    const { watch, playing } = view;
    view.watch = null; // the checks see it as part of what it is drawn in
    view.playing = node;
    setClock(clock.t);
    node.placedAtClock = clock.id;
    node.placement = at;
    draw(node, 1);
    setClock(clock.t);
    Object.assign(view, { watch, playing });
  }

  /** Several pieces keep their places among each other. */
  function drawTogether(node, at) {
    const all = view.place(node);
    const r = at.k / all.k;
    for (const n of node.nodes) {
      const p = view.place(n);
      const x = at.x + (p.x - all.x) * r;
      const y = at.y + (p.y - all.y) * r;
      drawAs(n, { x, y, w: p.w, h: p.h, k: p.k * r });
    }
  }

  return { draw, drawAs, takeOver, sign };
}

/** What two windows have in common; without an outer one the first. */
export const common = (window, outer) =>
  outer
    ? [
        Math.max(window[0], outer[0]),
        Math.max(window[1], outer[1]),
        Math.min(window[2], outer[2]),
        Math.min(window[3], outer[3]),
      ]
    : window;

function isDrawnIn(node, kid, free) {
  if (free !== undefined && !!kid.def.free !== free) return false;
  const home = kid.homes[homeNow(kid)];
  if (home?.on && !inFlight(kid)) return false; // drawn last, against what is below
  return home?.parent === node && home.t <= clock.t && !(kid.def.under && inFlight(kid));
}
