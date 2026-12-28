// What leaves the picture and is there again soon after: by itself, made anew, or because a new picture did not have it.
import { ownName } from '../film/index.js';
import { bare, lineOf } from '../problems.js';
import { isDrawn } from './new-names.js';
import { parentAt } from './where.js';

const NEW_SCENE_S = 20; // what comes back later than that belongs to a new scene
const BLINK_S = 0.6;
const TOGETHER_S = 0.9; // what comes back so close together is told of once

/** What a thing is known by to the viewer: its kind and name, or itself where it has none. One made anew with the same name is the same to them. */
function knownBy(node, t) {
  const text =
    node.def.name === 'text' ? (node.text ?? '') : node.tracks.label?.target(t) || ownName(node);
  const name = String(text).trim();
  return /\p{L}/u.test(name) ? `${node.def.name}|${name}` : node;
}

/** A heading goes and comes with what stands under it. */
const isThing = ({ homes, nodes, def, owner, site }) =>
  homes.length &&
  !nodes &&
  !def.carrier &&
  !def.overlay &&
  !owner &&
  !def.attach &&
  !def.isHeading &&
  lineOf(site);

/** What is on the stage at t, by what it is known by. */
const onStageAt = (film, nodes, t) =>
  film.at(t, () => {
    const on = nodes.filter(
      (node) => film.presence(node) > 0.5 && !(node.def.layout && !node.framedAt(t)),
    );
    return { nodes: new Set(on), known: new Map(on.map((node) => [knownBy(node, t), node])) };
  });

/** Whether it was away as long as a viewer remembers it, and the film did not stop meanwhile, for a new part or to let them think. */
function isMissed(film, gone, t) {
  const away = t - gone;
  return away > BLINK_S && away < NEW_SCENE_S && !film.stopsBetween(gone, t);
}

/** Everything that comes back: node -> { gone, t }[]. */
function comebacks(film) {
  const nodes = film.nodes.filter(isThing);
  const seen = nodes.flatMap((node) => node.seen.keys.map((key) => key.t));
  const changes = [...new Set([...film.pictures.map((p) => p.t), ...seen])]
    .filter((t) => t > 0.3)
    .sort((a, b) => a - b);
  const looks = [...changes, film.duration].map((t) => t - 0.02); // each just before the next change
  const stages = looks.map((t) => onStageAt(film, nodes, t));
  const list = new Map();
  const goneAt = new Map();
  for (const [i, t] of changes.entries()) {
    const [before, now] = [stages[i], stages[i + 1]];
    for (const [key, node] of before.known) {
      if (!now.known.has(key) && !now.nodes.has(node)) goneAt.set(key, t);
    }
    for (const [key, node] of now.known) {
      if (!goneAt.has(key)) continue;
      const gone = goneAt.get(key);
      goneAt.delete(key);
      if (before.nodes.has(node) || !isMissed(film, gone, t)) continue;
      if (!isDrawn(film, node, looks[i + 1])) continue;
      list.set(node, [...(list.get(node) ?? []), { gone, t }]);
    }
  }
  return list;
}

/** Whether it comes back in something that returns at the same time: that is told of. */
function isInReturning(list, node, t) {
  const isBack = (up) => list.get(up)?.some((back) => Math.abs(back.t - t) < TOGETHER_S);
  for (let up = parentAt(node, t + 0.5); up; up = parentAt(up, t + 0.5)) {
    if (isBack(up)) return true;
  }
  return false;
}

/** @returns {{ parts: string[], gone, t, line }[]} gone: when it left; t: when it is back */
export function returns(film) {
  const found = [];
  const list = comebacks(film);
  for (const [node, all] of list) {
    for (const { gone, t } of all) {
      if (isInReturning(list, node, t)) continue;
      const name = bare(node, film, t + 0.6);
      const isNear = (x) => Math.abs(x.t - t) < TOGETHER_S;
      const same = found.find(isNear);
      if (same) {
        if (!same.parts.includes(name)) same.parts.push(name);
        continue;
      }
      const picture = film.pictures.find(isNear);
      if (picture?.isAgain) continue; // on purpose
      const cue = film.cues.findLast((c) => c.t <= t + 0.05);
      const line = lineOf(picture?.site) || cue?.source || lineOf(node.site);
      found.push({ parts: [name], gone, t, line });
    }
  }
  return found;
}
