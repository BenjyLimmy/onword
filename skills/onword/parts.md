# Films with parts

This page goes with [SKILL.md](SKILL.md).

```js
import { add, ask, box, film, link, list, row, say, show } from 'onword';

// Answer: the browser keeps what it fetched, so the second time nothing comes from far away.
// Wrong idea: every time the map comes from far away.
// Movement: the first question runs on to the server, and the map comes back in two steps; the second one turns round at the browser.
export default film('Why does a page open faster the second time?', { colours: { map: 'green' } }, () => {
  const you = box('you', { icon: 'person' }), server = box('server', { icon: 'server', sub: 'far away' });
  const browser = list([], { label: 'browser', capacity: 1, size: 'l' });
  const near = link(you, browser), far = link(browser, server), line = row(you);
  show(line); // one thing first: what the first sentence is about

  say`You want to look at a map. ${() => { line.add(browser); add(near); near.send('map?'); }}So you ask your browser.`;
  say`It has none, ${() => { line.add(server); add(far); far.send('map?'); }}and asks a server, far away.`;
  say`The server ${() => { far.reply('map', { as: 'map' }); browser.push('map', { as: 'map' }); }}sends the map, and the browser keeps it.`; // what arrives becomes the content of its place
  say`From there ${() => near.reply('map', { as: 'map' })}it comes to you.`;
  ask`And when I open ${() => browser.mark('map')}the same map tomorrow?`; // what the question is about is ringed
  say`You ask ${() => near.send('map?')}your browser again. ${() => near.reply('map', { as: 'map' })}It has the map, and gives it to you at once.`;
  say`Nothing ${() => { far.out(); server.out(); }}had to come from far away.`;
});
```

## What is sent, and what becomes of it

- **One thing first.** What the first sentence is about stands alone, large in the middle. `add` the next one at the word that says what it is.
- **Send the thing itself**, the map, the ticket, the 4, not a word for what is done. It becomes the content of its place: `link.reply('map'); list.push('map');` in one function. Of several, write every send first, then every push.
- **What ends the receiver strikes it**: `link.send('stop', { as: 'failed' }); web.set({ state: 'ghost' });`. What is still on its way to it gets lost, and `web.reset()` brings a fresh one into the outline.
- Changes in one function begin together. After something that travels (`send`, `reply`, `show`, `type`, `walk`) the next one waits until it has arrived. A message and what it brings take 3 s: say six words or more after them. `{ lands: true }` lets it set out earlier and arrive on its word.

## The stage

- **Making a thing shows nothing; `show` and `add` do.** `show(...)` replaces the picture: what is in both goes to its new place. `show(pic, { again: true })` says that it comes back on purpose: `check` does not remark on it. After a `show` without them, links are named again: `show(line, near, far)`.
- `row`, `col`, `grid(columns, ...)`, `over`, nested, options last: `gap: 'near'`, `align: 'start'`, `label: 'server'` for a frame with a title. A layout is a part: `.add(x, { before: y })`, `.swap(old, fresh)`, `.remove(x)`, `.fold()` into one box.
- Who talks to whom stands side by side, cause left, effect right. Three boxes in a row are too low for the screen: let the middle one be a list that fills, or stand one below; programs and stores are a `system`, and a map with more than one row is a `board`.
- A picture makes its room once, before its second thing comes, and once more for what comes much later. Otherwise `add` moves nothing, and what goes leaves its place empty.
- `add(x, { from: y })`: y goes there and becomes x; `copy: true` leaves y where it is. y may be a piece, `from: file.at('80')`.

## What there is

`onword parts <name>` tells all that a part takes. Every part has these (all: `docs/reference.md`):

- **Options**: `as`, `label` (small whatever the size), `size: 's' | 'm' | 'l' | 'xl'`, `state: 'ghost' | 'off' | 'busy' | 'ok' | 'no'`.
- **Colours are meanings**: `colours: { request: 'blue', wanted: ['yellow', 'ivy'] }`, of `blue green yellow red purple teal`. The words listed take it wherever they stand, in a drawing too.
- **Change**: `.to(new)` becomes this, and what stays the same glides; `.set({ sub, state, label })`; `.as('request')`, `.as(null)`; `.out()` pale, no longer counts, `.back()`; `.reset()` as it was when it was first shown; `all(a, b).as('x')` for several.
- **Pieces**: `.at(key)`, by text or by place, counted from 1; `-1` is the last, `[2, 5]` a stretch. A piece works where a part works: `link(list.at('ivy'), page)`. It must be there already: make the link after the change that brings it.
- **Point**: `.mark()` rings it, `.mark('text')` rings words that stand in it; `focus(a, b)` quiets the rest. Both end with the line, or stay with `{ hold: true }`.
- **One quantity, many things**: a `value()` for any number, place, fill or state.

| Part | Take it for |
|---|---|
| `box`, `icon`, `text`, `number` | a thing with a name, a sign, words, an amount that counts |
| `link` | who sends what to whom: `.send(x)`, `.reply(x)`, with `{ refused: true }` or `{ lost: true }`; `.cut()`; `.flow(2)` is traffic, with `{ served: 1 }` a line grows before the receiver |
| `cells` | many equal things that count as one |
| `list` | a list; a queue with `across: true`; a stack with `up: true`; `capacity` draws the free places |
| `table`, `code`, `terminal` | rows and columns, source, commands |
| `system` | programs and stores: what each holds now, which line runs, where it dies; two designs under each other |
| `board` | one picture of many things that each sentence changes a little: plates, cards that go from one to the next, arrows, bars, a drawing of your own; written as scenes, each a patch of the last. For a machine, a body, a court, a whole map of programs |
| `graph`, `tree` | what depends on what; a node is a name or a ready part, `g.add(web, { from: 'db' })` |
| `timeline` | which way survives one moment, or which step has to come first: rows on one axis, a line that crosses all or some of them at its word, what is lost there and begins again, and what came of each row at its end |
| `sequence`, `lanes`, `ruler` | messages in their order, what several things do at one time, a line of time or numbers |
| `axes`, `bars`, `histogram` | a curve that is read, amounts side by side, how often |
| `formula`, `shapes`, `plane` | terms that move, proofs that turn and cut, vectors and matrices |
| `brace` | a name for a stretch of something |
| `value`, `zoom`, `custom` | see SKILL.md |

## When it is not what you meant

| You see | Write |
|---|---|
| the first thing small, or beside the middle | the next one a sentence later; a graph opens with two or three nodes |
| a line that leaves on the far side, or goes round | the two next to each other in one row, or `link(a, b, { from: 'top', to: 'left' })` |
| an item that goes too fast from list to list | the two lists beside each other; more than 500 px apart, a drawing |
| a queue in two rows | `columns: 8`, and shorter words |
| lines in an S to a list that is still empty | `capacity: 3`, the places that it will need |
