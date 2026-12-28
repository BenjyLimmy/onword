# How to write a part

A part is a thing a film can show: `box`, `cells`, `list`. You say what it holds, how large it is and how it looks for given values. onword does everything else: when a change starts and how it moves, where the part stands, how it enters, leaves, travels, is marked, held or made quiet. You never write a time, an easing or a place on the stage.

For a drawing that one film needs, use `custom()` in the film (`onword parts custom`). Write a part when several films need it.

Each family of parts has a file or a folder in `src/parts/` and a line in `src/index.js`. Every part has two texts, which `onword parts <name>` prints: `doc`, its arguments and verbs, and `example`, the body of a film in 5 to 12 lines that runs as it is. If the example uses colours of the film, they stand beside it: `colours: { quick: 'blue' }`, and are printed with it. After this page read `src/parts/brace.js`, a part in one file.

Four words used here:

- A **prop** is a value of a part that can change during the film.
- A **kid** is a part that stands inside another one.
- A **verb** is a method that an author calls in a film: `.put()`, `.fill()`.
- The **pen** records what is drawn in one frame.

## A complete one

```js
import { part, panel, amount } from '../part/index.js';

const letter = part('letter', {
  args: ['text'], main: 'text', framed: true, ownLabel: true,
  props: { text: 'text', open: ['amount', 0] },
  size: (pen, s) => ({ w: pen.measure(s.text, { size: 's' }) + 60, h: 76 }),
  draw(pen, s) {
    const mid = panel(pen, s, 0, 0, s.w, s.h, { radius: 'm' });
    pen.text(s.text, mid.x, mid.y, { size: 's', align: 'center', fill: s.tone.text });
    if (s.open > 0) pen.line(20, s.h - 18, 20 + (s.w - 40) * s.open, s.h - 18, { stroke: s.tone.text });
  },
});

export const inbox = part('inbox', {
  doc: "inbox([...], { label, as }); .put(x) .take(i) .readAll(each?)",
  example: "inbox(['invoice', 'reminder'], { label: 'new' })",
  args: ['letters'], framed: true, look: 'rimmed',
  make({ letters }) { this.setKids(letters.map((x) => letter(x))); },
  size: (pen, s) => ({ w: Math.max(220, ...s.kids.map((k) => k.w)) + 48, h: 24 + Math.max(1, s.kids.length) * 100 }),
  arrange: (pen, s) => s.kids.map((k, i) => ({ x: 24, y: 24 + i * 100, w: s.w - 48 })),
  draw(pen, s) { pen.rect(0, 0, s.w, s.h, { fill: 'sunk', stroke: s.tone.rim, width: 'thin', radius: 'l' }); },
  verbs: {
    put(x, options) { return this.kid(typeof x === 'string' ? letter(x) : x, options); },
    take(i = 1) { return this.unkid(this.at(i)); },
    readAll(each) { return this.visit(this.kids, (x, n) => { x.set({ open: 1 }); each?.(n); }); },
  },
});
```

With this alone all of these work: `b.put(a.take(2))` travels from one inbox to the other, `box.at('invoice').as('paid')`, `box.mark(2)`, `link(box.at(1), server)`, `focus(box.at(1))`, `box.put('x', { from: server, copy: true })`, `box.hold(key)`, `box.reset()`.

## Props: the kind decides how a change moves

`props: { name: 'kind' }` or `{ name: ['kind', first value] }`. Every part also has `as`, `state`, `label`, `size`.

| Kind | For | A change |
|---|---|---|
| `amount` | 0 to 1: lit, open, struck out | 0.42 s |
| `number`, `numbers` | a place, a size, a window `[a, b]` | slides, 0.8 s |
| `count` | a quantity the viewer reads | fills the words about it, 0.6 to 2.4 s |
| `text`, `icon` | words, an icon's name | the old goes, then the new comes, 0.42 s |
| `colour` | a second colour beside `as` | 0.42 s |
| `shape` | a function of x (a curve) | one bends into the other, 1 s |
| `point` | a place on axes | goes there on a straight way, 0.8 s |
| `step` | what has nothing between two of its values, a word or a whole number, where the part fades it itself | the old value until the half, then the new one, 0.6 s |
| `fixed` | what never changes, or jumps | at once |

These seconds are those of `.set()`. A verb `.to()` of a part calls `this.goThere({ name: value }, options)`: as long as the words about it, or `{ d }`.

An author may give a function or a `value()` for any prop but `fixed` and `shape`; you read a plain value either way.

## What you write

Every function gets `(pen, s)`; `this` is the part. Coordinates are px of the part's own box, from its top left corner; text at size `s` is 40 px.

- `args`: names of the arguments in order, `'...rest'` for all of them; an options object may follow. Or a function that returns the props.
- `main`: the prop that `.to(x)` changes and `.at('text')` matches. It is also the name of the part: a focus elsewhere leaves it bright when the sentence says these words. Where they are none, as on the bars of a timeline, of which several say the same, write `nameless: true`.
- `make(args)`: runs once; `this.setKids([...])`. What it sets is the starting state.
- `size(pen, s)`: `{ w, h }` for these values. onword asks for every state the part reaches in a picture and keeps room for the largest, so `s.w`, `s.h` in `draw` can be larger than what you ask for now: say where the content stands in it. What can take more or less room adds `min: [w, h]`, `max: [w, h]`, and `ratio: true` if its shape must stay. Text parts do not grow. Words or digits that follow a value keep their place: `settleWidths` and `widthNow` in `src/parts/shared/steady-width.js`; all digits in a `text` prop that is a function get the same room by themselves. A piece without `size` takes what its part's `arrange` gives it, and keeps that size when it is shown elsewhere.
- `arrange(pen, s)`: a place for each of `s.kids` (each has `w`, `h`, `node`), in the same order: `{ x, y, w, h, k }`; `k` is a scale, and what you leave out keeps the kid's size. Asked again whenever kids or props change; the kids slide there.
- `draw(pen, s)`: draws this one frame from `s`. It must depend on nothing else: no counters, no `Math.random`, no measuring of the page. Kids draw themselves, on top. In `draw`, `live` and `rect` never read `this.kids`: outside of a verb it is the last state of the whole film. `this.members.target(clock.t)` (`clock` from `src/time/index.js`) are the kids of this moment, and `this.pieces` all that there ever are, for a size or a place that holds for the whole film.
- `find(key)`: the piece (or a list of pieces, which then act as one) for `.at(key)`, or nothing; `keys()`: what to offer when the key is wrong. Without them: position from 1, or the text of `main`. `.at(-1)`, `.at('last')` and ranges with them are worked out for you when `find` takes positions from 1; it is asked with the key as written first, so a pair `[row, column]` is yours to read.
- `options: { put: ['as', 'from', 'copy'] }`: the options each verb takes, by name. Any other is reported with the nearest right name and does not reach the verb. Where the arguments before them may be objects themselves (`bars.push({ name: 2 })`), `objects: { push: 1 }` says how many there are. A verb that takes none has no line here; `inner: ['plan']` names verbs that only onword itself calls.
- What stands behind all that a verb takes is told, by the number of arguments in its definition: name each of them, `to(a, b, options)`. A verb with `...rest` takes any number, and has to use or to refuse every one.
- `sizes: false, sizesWhy: 'it takes the room of its frame'`: this part has no size, and `size` given to it is an error. Without that it must obey `s`, `m`, `l` and `xl`.
- What an author may write, and when. A call that is accepted has to change something: `test/part/silent-calls.test.js` tries every option, state and verb of every part, and a new one needs a sample in `test/support/calls/`.
  - `hidden: ['step']`: props that only the part itself writes. `this.setOwn({ step: 2 })` writes them.
  - `atStart: ['rows']`: options that count only when the part is made; `.set()` refuses them.
  - `untilShown: ['direction']`: options that may still be changed before the part is in the picture.
  - `instead: { at: '.moveTo(x, y)' }`: the verb to write in the place of an option that cannot be set.
  - `pointsOnly: 'it is a place to point at: .mark(), focus()'`: a piece without a look of its own; this sentence is told when somebody sets one.
  - `drawnByWhole: true`: a piece that your part paints itself, as code paints its words; `remove(piece)` is then refused.
  - `letters(pen, s, up)` on such a piece: `{ text, style, fill, x }`, its words as they are written and the middle of them in its own place, so that they can go elsewhere (`add(x, { from: piece })`); `loses(piece, t)` on your part leaves their place empty, and `reword(piece, words, how)` writes others there for `piece.to(words)`. Without `loses` they stay.
  - `ownGhost: true`: `draw` shows `s.ghost` itself, so its pieces do not go pale a second time.
- `reads()`: how many words must be read when it enters or its `main` changes; the next line waits for them.
- `get: { slope(s, up) }`: a number others may read, `line.slope`, also at every frame.
- `holds: true` on a piece: your part has room for what it holds at its side, `.hold(key)`: the size of a kid in `s.kids` counts that room, and your `size` and `arrange` have to leave it. Without it the piece holds nothing, as it stands among its neighbours, and the author is told what to write instead; `holds: 'hold it at a place on it: ax.at(3, 9).hold(...)'` says it in your words. A whole part always holds.
- Flags: `framed` (has a border: signs sit on its corner), `empty()` (true while nothing of it is seen: lines go through it, nobody looks for its name), `ownLabel` (you draw `label`; otherwise it stands above the part), `look: 'rimmed'` (it holds others: pale inside, coloured border), `enter: 'draw'` (no fade; you draw the first `s.enter` of the strokes with `upTo`; on the way out `s.enter` stays and the part is faded for you), `enters: 'long'` (it comes while the words about it are said; seconds or a function also do), `ownMark` (you draw the mark yourself from `s.marked`, 0 to 1: a curve is hugged, not boxed; `s.quiet` tells in the same way how quiet the part is), `under: true` (drawn below the other kids, also while it travels), `last(pen)` on a piece of a piece, with `wordsLast: true` on the part (0 to 1: how much of it is drawn over all that the part holds; the names in `shapes`), `scope: 'terminal'` (colours of the dark window for it, its pieces and the ring round them), `wide: true` (its picture goes to 40 px from the edges, and a second one under it waits until the first has given the room), `ownSign: 'no'` (you draw the sign of this state yourself), `movedBy: ['box']` (props that move it by themselves, so that its words on their way are not told as lying on others), `small: true` (its kids, like any held thing, take the size and form of their own `compact(pen, s)` if they have one).
- `body(pen, s)`: `[x, y, w, h]`, what is there now of the room it keeps (a list with room for six and two items in it): links, the label and what it holds keep to that. `ring: [dx, dy]`, or a getter `ring()` in `get`: how far outside its box a mark goes round it (a third of their size from the ends of letters: `clear(px)`, `roundThing(this)` in `src/parts/shared/rings.js`); less than nothing where neighbours touch; `[dx, above, below]` where these differ. A getter `ground` on a piece gives the ring the colour of the words on a filled face; without it the ring is ink with a thin rim of the ground. `named: { s: 48, m: 76 }`: px of a kid at each named size; `check` says when one could not be kept.
- `entered(t)`: runs when it has been put into a picture, for pieces that come out of something already there.
- `settle(film, setClock)`: runs once after the layout, for what must be chosen for the whole film, such as the side of a label; `film.place(x)` and `film.presence(x)` answer for the moment you set.
- `dim(s)`: 0 to 1, how quiet it is by itself; a focus or a mark on it lifts that.

### Kids that say themselves where they are

A dot on a curve, a note on a timeline: give the kid `rect(pen, s, up)` returning `{ x, y, w, h }` in the parent's px. It is read at every frame, so it can follow a function. `up` is the parent's `s`; what the parent works out once a frame goes in its `live(pen, s) { s.toX = ... }`. `clip(pen, s)` on the parent returns the window its kids are cut to (`free: true` on a kid lets it out). `this.kid(dot, { hidden: true })` makes it without showing it: the author's `add(dot)` or `show(axes, dot)` does. `zoom(x, times)` on the parent takes over `zoom()` for what is inside it; it is called without `x` to go back.

## In `s`

Your props (of a piece whose own colour may be missing: `inherit(s.as, up.as)` from `src/parts/shared/tint.js`, or it goes through ink while it changes), plus `w h` (the box), `t` (seconds, for a turning sign only), `px` (its text size), `enter`, `ghost off out` (0 to 1; `out`: the author said `.out()`; the part is made pale for you, with a trace of its colour), `hue` (or null), `ink` (words in its colour), `tone`: `fill rim edge text second line`, already mixed while the colour changes. `s.of(kid)` is where a kid is now: `{ x, y, w, h, a }` (`a`: how much of it is there), for edges and brackets. A `text` prop that is changing is not a string: hand it to `pen.text`, `pen.block`, `pen.icon`, `pen.measure`, or ask `amount(s.sub)` (0 to 1: is there anything).

Colours are theme names, never hex. A hue only ever comes from `s.tone` or `s.ink`.

## The pen

The methods are those of the class `Pen` in `src/draw/pen.js`; `onword parts custom` lists the most used. In a part there are three more: `pen.block(text, x, y, { width, size, upTo })` for text of several lines, `pen.blockSize(text, style)`, `pen.lines(text, style)`. `alpha`, 0 to 1, in the style of a call fades what that call draws. Ready pieces from `src/part/index.js`: `panel(pen, s, x, y, w, h)` (the face of a box in its colour and state; returns its middle), `slot` (an empty place), `ring`, `badge`, `dot`.

## In a verb

Return what was made or taken, otherwise `this`.

- `this.set({ open: 1 })`, `this.change('open', 1, { d, ease, t })` when the kind's own motion is wrong.
- `this.kid(x, { from, copy })`, `this.unkid(x)`, `this.setKids([...], { from: (kid) => source })`: one new list; who came, left and moved is found by comparing. Reuse the kids that stay: that is what makes them glide.
- `this.wave(things, (x, i) => ..., { order: 'scatter' })`: one after the other; more than eight fill the words about them.
- `this.visit(things, (x, n) => ...)`: the mark walks along them until the next cue.
- `this.journey(seconds | 'long', (t, d) => ...)`: something travels or is written; what the author writes next waits for its end. The seconds are the least: a long way gets more where the fourth argument, `(t, d) => px a second`, says how fast it goes. Inside, `this.change(prop, v, { t, d })`. A third argument says what travels, as the author would (`'the mark'`), for the report when the next word comes too soon.
- `ends: { lit: 0 }` in the definition: with this value of a prop the part is ended, as with `.out()`: a message strikes it, and traffic to it stops.
- `rig.film.delivered(this, 'words')`: the message with these words that has just come over a link to this part, or nothing, also when it was refused or lost. Without words: the first one that nothing has taken over yet. `this.kid(item, { from: message })` lets it go on into its place. A kid that comes in while a message arrives at its parent gets this without a call, unless it says itself where it stands (`rect`).
- `this.now`: the props as they are at this word. `this.kids`, `x.text`.
- Kids in an order (items, rows, bars): take `...ordered` from `src/parts/shared/ordered-verbs.js` into the verbs. It has push, pop, shift, insert, swap, sort, to and walk, with one choreography: who leaves goes first, who passes others is lifted over them, a sort fills place after place.
- `problem('what is wrong', 'the repair')`: goes into the report with the line of the film file. Never throw.

## Where a new part is named

Its own code goes in `src/parts/`. Then, in this order:

| File | What to write there |
|---|---|
| `src/index.js` | the line that exports it |
| `test/index.test.js` | its name in `PARTS` |
| `test/support/calls/parts.js` | a sample with every option it takes |
| `test/support/calls/more-verbs.js`, `more-pieces.js` | a sample for its verbs, and for each kind of piece |
| `test/support/every-part.js` | a sample, so that it is tried beside, in and at every other part |
| `test/part/silent-calls.test.js` | only a call that may change nothing, with why, in `RIGHT_AS_IT_IS` |
| `examples/parts/<name>.js` | a film with every verb |
| `skills/onword/parts.md` | its row under "What there is" |
| `scripts/pictures/shots.js` | in `PARTS`, the second of its example that is drawn |
| `docs/reference.md`, `docs/media/sources.json` | nothing by hand: `node scripts/pictures.js <name>` writes them and draws the pictures |

`doc` has at most 1500 letters and `example` at most 12 lines (`test/cli/parts.test.js`).

## Prove it

1. First look at strips between two steps, from one verb to the next: `onword look film.js --from 3 --to 4` gives 12 frames of that stretch. Then the same with `--night`, which writes files of its own.
2. Add `test/parts/<family>.test.js`. The helpers in `test/support/` build a film in node and read places, props and texts at any second. A film measures its words with its fonts, which node lacks: import `test/support/build.js`, or in a script of your own `test/support/browser.js`, which stands in for them and awaits `loadFonts()`. Without it: "measure() before loadFonts() has finished". Go through a film with every verb frame by frame: no frame is empty, nothing jumps or appears at once, and a second gives the same picture whichever second was asked for before it.
3. Add a film with every verb of the part to `examples/parts/`. The tests find it there by themselves: `check` may refuse nothing in it, and everything in it must have a place.
4. Run `npm test`.
5. Look at frames in full size: `onword look film.js 3.2 3.4 3.6`.
