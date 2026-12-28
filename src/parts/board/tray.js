// A plate that is a tray: its cards lie side by side in the order in which they came, and close up when one leaves.

import { kindOf } from './scenes.js';

/** From one card in a tray to the next, and from its ends to the first and the last. */
export const TRAY_PX = { gap: 14, end: 20 };

export const isTray = (value) => !!value?.tray;

/** The cards of each tray, the first one first: Map of tray to [key]. `before`: the same of the scene before, `landings`: the cards that take the place of another one. */
export function ordersIn(scene, before = new Map(), landings = new Map()) {
  const orders = new Map();
  for (const [tray, value] of Object.entries(scene)) {
    if (!isTray(value)) continue;
    const isHere = (key) => scene[key]?.in === tray && kindOf(key, scene[key]) === 'card';
    const had = before.get(tray) ?? [];
    const landed = new Map([...landings].map(([key, under]) => [under, key]));
    const stays = had.map((key) => landed.get(key) ?? key).filter(isHere);
    const comes = Object.keys(scene).filter((key) => isHere(key) && !stays.includes(key));
    orders.set(tray, [...new Set(stays), ...comes]);
  }
  return orders;
}

/** What a card in a tray has before it: when this changes, it moves up or back. */
export const aheadOf = (key, scene, orders) => {
  const order = orders?.get(scene[key]?.in);
  return order
    ? JSON.stringify(
        order.slice(0, order.indexOf(key)).map((one) => {
          const { card, w, state } = scene[one];
          return [card, w, state === 'ok'];
        }),
      )
    : '';
};

/** The middle of each card of a tray across its plate. `widths`: Map of key to px, at growth `g`. */
export function acrossTray({ box, tray, order, widths, g }) {
  const places = new Map();
  const way = tray === 'left' ? 1 : -1;
  let x = tray === 'left' ? box.x + TRAY_PX.end * g : box.x + box.w - TRAY_PX.end * g;
  for (const key of order) {
    const w = widths.get(key);
    places.set(key, x + (way * w) / 2);
    x += way * (w + TRAY_PX.gap * g);
  }
  return places;
}
