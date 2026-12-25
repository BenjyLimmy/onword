---
name: onword
description: "Turns one JavaScript file, a narration with each picture change written at its word, into a narrated animated mp4. Use for any narrated animated film: 'make a video about X', a lesson film, a diagram or a drawn scene that moves with a voice, or to change such a film."
---

# onword

You write one JavaScript file: what is said, and at the word where something changes, the change. onword speaks it, times it, lays out the parts, adds effects and subtitles, and makes one mp4.

It needs the command `onword`. If that is missing, ask the user, then: `git clone https://github.com/BenjyLimmy/onword && cd onword && npm install && npm link && onword setup`. `setup` fetches a browser (about 200 MB) and names what else is missing. The documents named below are in that repository.

## First the movement

A film is good when one movement in it shows the answer. Settle this before any code:

1. **The question**, in the viewer's words. It is the title.
2. **The answer**, in one sentence.
3. **The movement that shows the answer**: what moves, by which rule, how it ends, and in which sentence. Somebody who watches without sound gets the answer from it. If a still picture with an arrow says as much, look for another movement.
4. **A row for each sentence**: what is said | what causes the change | how the old becomes the new. A row without a change goes out, one with two becomes two sentences.

Write the answer and the movement as comments above the film. Everything round the movement stays calm, so that it is the thing one remembers.

| The answer is about | What moves | `onword patterns` |
|---|---|---|
| more coming in than going out | marks keep coming, and a line grows by itself | `queue` |
| something that feeds itself, or never stops | it goes round and round, through every rest | `loop` |
| how much, how many, how far | one quantity runs, and a curve, a number and a crowd follow it | `few-to-many`, `any-n` |
| how fast something changes | a height is measured on a curve, and it writes a second curve below | `trace` |
| one in very many, near and far | the camera goes in, and out again | `scene` |
| what a change is good for | the same scene runs again and ends differently; or both at once | `again`, `side-by-side` |
| what happens on the way | the thing itself goes through all stations, or into a box that opens | `one-trip`, `inside` |
| what is sent and then stays | the message arrives and becomes the content of its place | `arrives` |
| what is stopped and begins anew | a blow stops it and what is on its way to it, others are turned away, a fresh one comes into its outline | `restart` |
| who gets what, and who does not | what is asked for goes there, and comes back or is refused | `refused`, `wanted` |
| what is the same, and what is not | one is laid on the other, and only what differs is seen; or a copy comes out of the original | `laid-on`, `copy` |
| what waits, and who decides the end | a clock runs over several bars | `over-time` |
| how fast little is left | half of it leaves, again and again | `halving` |
| the last ten seconds | the first picture comes back, changed to the answer | `ending` |

`onword patterns <name>` prints a short film and its picture. Take the nearest and change its words and names.

**Parts or a drawing?** Both are full ways to make a film. Take parts (boxes, links, lists, charts) for things that talk to each other, hold something or are counted: onword places them. Draw it yourself with `custom()` when the viewer knows the thing by its look (a road, a cell, a machine, a wave), or when lengths must be compared by eye. One drawing may carry a whole film, and real parts can stand in it.

## Two films to start from

A diagram, made of parts:

```js
import { add, ask, box, film, link, list, row, say, show } from 'onword';

// Answer: the browser keeps what it fetched, so the second time nothing comes from far away.
// Movement: the first question runs on to the server, and the map comes back in two steps; the second one turns round at the browser.
export default film('Why does a page open faster the second time?', { colours: { map: 'green' } }, () => {
  const you = box('you', { icon: 'person' }), server = box('server', { icon: 'server', sub: 'far away' });
  const browser = list([], { label: 'browser', capacity: 1, size: 'l' });
  const near = link(you, browser), far = link(browser, server), line = row(you);
  show(line); // one thing first: what the first sentence is about

  say`You want to look at a map. ${() => { line.add(browser); add(near); near.send('map?'); }}So you ask your browser.`; // who acts comes at the word that brings it in
  say`It has none, ${() => { line.add(server); add(far); far.send('map?'); }}and asks a server, far away.`;
  say`The server ${() => { far.reply('map', { as: 'map' }); browser.push('map', { as: 'map' }); }}sends the map, and the browser keeps it.`; // what arrives becomes the content of its place
  say`From there ${() => near.reply('map', { as: 'map' })}it comes to you.`;
  ask`And when I open ${() => browser.mark('map')}the same map tomorrow?`; // what the question is about is ringed
  say`You ask ${() => near.send('map?')}your browser again. ${() => near.reply('map', { as: 'map' })}It has the map, and gives it to you at once.`; // cause, effect, rest
  say`Nothing ${() => { far.out(); server.out(); }}had to come from far away.`; // the picture says what is true now
});
```

A drawing whose movement is the explanation:

```js
import { ask, box, custom, film, pause, say, show, value } from 'onword';

// Answer: the Moon turns once in the time in which it goes round us once.
// Movement: the Moon goes round us with a red spot on it, on and on. Without a turn of its own the spot leaves us; with one it stays.
export default film('Why do we always see the same side of the Moon?', { theme: 'night' }, () => {
  const round = value(180), turn = value(0); // in degrees: how far round us, how far about itself
  const moon = (s) => [960 + 390 * Math.cos((s.round * Math.PI) / 180), 540 - 390 * Math.sin((s.round * Math.PI) / 180)];
  const sky = custom({
    w: 1920, h: 1080, name: 'the sky', state: { round, turn }, // the drawing follows both
    places: { earth: [960, 540], moon: (s) => [moon(s)[0] - 115, moon(s)[1] - 115, 230, 230] },
    draw(pen, s) {
      const [x, y] = moon(s);
      pen.circle(960, 540, 390, { stroke: 'line' });
      pen.line(960, 540, x, y, { stroke: 'muted', dash: true });
      pen.circle(960, 540, 200, { fill: 'blue' });
      pen.group({ x, y, rotate: -s.turn }, () => {
        pen.circle(0, 0, 100, { fill: 'muted' });
        pen.circle(60, 0, 24, { fill: 'red' });
      });
    },
  });
  sky.at('earth').put(box('you', { icon: 'person' })); // a real part stands at a named place of the drawing
  show(sky);

  say`From the Earth you always see the same side of the Moon. A red spot marks it.`;
  ask`So ${() => sky.mark('moon')}the Moon never turns?`;
  say`Let us try that. ${() => round.flow(45)}The Moon goes round you, and it does not turn. The spot leaves you, and you see the back.`; // goes on by itself, through the rests too
  say`Once more, ${() => round.to(540)}from the start.`;
  say`Now ${() => { round.flow(45); turn.flow(45); }}it also turns, once in every round. The spot stays with you.`;
  pause(3); // the movement alone, without the voice
  say`So the Moon does turn: once, in the time in which it goes round you once.`;
});
```

## Tell one thing at a time

- **One question, one answer.** The case comes before its name and its rule. Two ideas are two films.
- **One step a sentence: cause, effect, rest.** A step is what one function sets going. onword rests for a second after it, so that it is seen. Two verbs that both move something are two sentences.
- **Each thing comes with the sentence that needs it.** A viewer reads all that stands there and misses what is said meanwhile. Open with what the first sentence is about, and give it that sentence alone: then it stands large in the middle. `add` the next one at the word that says what it is.
- **Send the thing itself**, the map, the ticket, the 4, rather than a word for what is done. It arrives and becomes the content of its place: `link.reply('map'); list.push('map');` in one function. What it causes begins there. What ends the receiver strikes it: `link.send('stop', { as: 'failed' }); web.set({ state: 'ghost' });`. What is still on its way to it gets lost then, and `web.reset()` brings a fresh one into the outline, also in the same function. A drawing says when it is over: `custom({ state: { on: 1 }, ends: { on: 0 }, ... })`. Of several, write every send first, then every push.
- **The picture says what is true.** What is gone, full or refused looks so and stays so, until the word that ends it. `focus` and `mark` only point: give the sentence an event as well.
- **An answer with parts is named before it plays.** Write its parts on the stage, a few words each, keep them there, and colour each at the word where it happens. When each part stops another failure, name one, run the scene, show what still fails, then name the next: `again`.
- **One new name a sentence**, in the voice's words, on the thing it belongs to. Eight named things in a picture are plenty; equal things without names (requests, cars) count as one.
- **`ask` is the question that the viewer has now**, one to three in a film. In a question longer than 2.5 s the thing it is about changes or is ringed at its word.
- **Let the movement run without the voice once**, for 3 to 5 s: `{ d: 4 }` at the last word before it, or `pause(3)` where something flows. The word for what was seen comes after it.
- **End in the picture of the question**, changed to the answer. Give the sentence that matters most a `pause(1)`.
- Spoken language, 20 words a sentence at most. Every fact is checked.

## Work like this

1. **Write the whole film in one go.** `onword parts <name>` tells the arguments, verbs and an example of a part.
2. **`onword check film.js`** answers in seconds: what refuses the film, each with its line and a repair, then remarks, then the pace, a row for each step. Mend all of it in one edit and check again, until no problem is left. The voice speaks meanwhile in the background; do not wait for it.
3. **Look at the story**: the sheet, whose path `check` prints, has a frame for each change and each sentence. Does each frame show what is said?
4. **Look at the movement**: `onword look film.js --from 18 --to 21` puts 12 frames of it in one picture. `check` ends with this command for the largest one. Has each thing a path? Does the effect begin where the cause arrives? In a drawing `check` sees a line through words, and little on the screen for long; what else crosses what is yours to see.
5. **Look at the size**: `onword look film.js 12` is one full frame.
6. **`onword check film.js --story`**, once: what each sentence changes, and what still stands from before and may contradict it.
7. **`onword make film.js`** waits for the voice, checks with its real times, draws, and proves one mp4 beside the film file. Then look at the sheet once more: from here on `check` and `look` use the real times too.

`make` takes `--out x.mp4`, and `--captions` for places where people watch without sound: the words in a strip below the picture. The built-in voice speaks English, on a Mac with Apple silicon, after a download of 8.7 GB: ask before `onword setup --voice`. `--voice none` makes a film without speech. Another voice, and what it finds hard to say: `docs/voices.md`.

## Time

- `` say`...` `` is the narrator, `` ask`...` `` the learner. A function inside runs at the word after it, one at the end when the line ends, and code between two lines in the gap. Make every part inside the function given to `film()`.
- **Leave words after a change**: `.to()` lasts as long as the words up to the next one, 0.6 to 2.4 s. `{ d: 3 }` sets the seconds. `.run(x)` of a value goes at an even pace and is there when the sentence ends, or after `{ d: 6 }`.
- **`.flow(rate)` goes on by itself**, so much a second, through every rest, and nothing waits for it; `.flow(0)` holds it. Use it when the running is the point: traffic, a wave, a wheel, time. Begin it before it matters and end it when the passage is over. Where it has to be somewhere at a word, write there `k.run(10, { lands: true }); k.flow(2);`: it goes evenly, is at 10 at this word, and goes on.
- Changes in one function begin together. After something that travels (`send`, `reply`, `show`, `type`, `walk`) the next one waits until it has arrived. `{ lands: true }` lets it set out earlier and arrive on its word.
- The rests come by themselves. `pause()` adds 1 s. `` say.quick`...` `` leaves out the second after a step, for a quick series.
- `check` refuses more than 2 s in which nobody speaks, unless `pause()` or a movement with `{ d }` of up to 6 s fills them, a picture that stands still, or only flows, for more than 8 s of speech, and words that go faster than 1,500 px a second. Why, and all other times: `docs/timing.md`.

## A drawing of your own

`custom({ w, h, name, state, places, draw(pen, s, { ease, mix }) })`, as in the second film. `onword parts custom` shows the pen, the sizes and the colours.

- **1920 x 1080 is the whole screen.** Shapes may run off it, words stay inside. Smaller, it stands in a layout like any part, at full size up to 1728 x 888.
- **`state` is what moves**: numbers, with `scene.to({ open: 1 })`, or a `value()` that other parts follow too. Both start and end softly already; `{ d: 3, even: true }` goes at one pace, for a fall or equal steps, and `ease(s.open, 0.5, 1)` is for what comes in a part of the way. `s.t` is the second of the film, for what sways or twinkles.
- **Draw one thing in a small function and call it many times**, with `pen.group({ x, y, scale, rotate }, fn)`. `rotate` is in degrees; a text has its middle at x, y. Spread a crowd by a rule of its number `i`, not by `Math.random()`: the film is built several times and must come out the same.
- **Real parts stand in it**: `scene.at('door').put(web)`. A place may be a function of the state, `door: (s) => [x, y]`, and what stands there goes along. They keep their verbs, links and messages. `s.of(web)` tells where a part is, `pen.part(web)` draws it turned or large.
- **The camera moves when distance is the sentence**: `zoom(scene.at('window'), { d: 3 })`, and `zoom()` back the same way. A place in the shape of the screen (16:9) is shown exactly, any other one with air round it. `keep: map` leaves a part where it is on the screen. To make a thing larger or to make room, change the layout.
- A scene with light in it wants `film(title, { theme: 'night' }, ...)`; a glow is `pen.circle(x, y, 300, { fill: 'yellow', fade: true, alpha: 0.5 })`. A drawing is silent until you say so: `scene.to({ fall: 1 }, { sound: 'arrive' })` is heard when the movement ends. The eight sounds: `onword parts custom`.

## The stage

- **Making a thing shows nothing; `show` and `add` do.** `show(...)` replaces the picture: what is in both goes to its new place. After a `show` without them, links are named again: `show(line, near, far)`. `add` and `remove` change the picture that is there.
- `row`, `col`, `grid(columns, ...)`, `over`, nested, options last: `gap: 'near'`, `align: 'start'`, `label: 'server'` for a frame with a title. A layout is a part: `.add(x, { before: y })`, `.swap(old, fresh)`, `.remove(x)`, and `.fold()` into one box, `.unfold()`.
- Who talks to whom stands side by side, cause left, effect right. The screen is wide and low, so a chain goes across it.
- A picture makes its room once, for all that comes until the next `show`. The first thing goes from the middle to its place before the second comes; after that `add` moves nothing. What goes leaves its place empty.
- `add(x, { from: y })`: y goes there and becomes x, and a part that says the same words is built round them. y may be a piece, `from: file.at('80')`, which leaves a gap. `copy: true` leaves y where it is. To move a thing as it is, put it into its new layout or list.
- `b.layOn(a)` lays b on a like a clear sheet, `b.liftOff()` takes it back. Put what differs at the end of its row, since the words behind it are pushed aside.

## What there is

Every part has these; `docs/reference.md` shows each part with its picture.

- **Options**: `as`, `label`, `size: 's' | 'm' | 'l' | 'xl'`, `state: 'ghost' | 'off' | 'busy' | 'ok' | 'no'`. An unknown one is an error.
- **Colours are meanings**, three are plenty: `colours: { request: 'blue', wanted: ['yellow', 'ivy'] }`, of `blue green yellow red purple teal`. The words listed take it wherever they stand, in a drawing too.
- **Change**: `.to(new)` becomes this, and what stays the same glides; `.set({ sub, state, label })`; `.as('request')`, `.as(null)`; `.out()` pale, no longer counts, `.back()`; `.reset()` as it was when it was first shown.
- **Pieces**: `.at(key)`, by text or by place, counted from 1, also in a list with `index: 0`; `-1` is the last, `[2, 5]` a stretch. A piece works where a part works: `link(list.at('ivy'), page)`. It must be there already: make the link after the change that brings it.
- **Point**: `.mark()` rings it, `.mark('text')` rings words that stand in it; `focus(a, b)` quiets the rest. Both end with the line, or stay with `{ hold: true }`. `brace(x, 'words')` adds words.
- **Keep**: `.hold(key)` small beside its owner; held by another one, it travels there. `.drop(key)`.
- **Several at once**: `all(a, b).as('x')`.
- **One quantity, many things**: `const k = value(2)`, then `k` or `() => 3 * k.now` for any number, place, fill or state.

| Part | Take it for |
|---|---|
| `box`, `icon`, `text`, `number` | a thing with a name, a sign (`onword parts icon`), words, an amount that counts |
| `link` | who sends what to whom: `.send(x)`, `.reply(x)`, with `{ refused: true }` or `{ lost: true }`; `.cut()`, `.mend()`; `.flow(2)` is traffic, `.flow(2, { served: 1 })` lets a line grow before the receiver, `.flow(2, { refused: true })` is turned away at one that is ended |
| `cells` | many equal things that count as one, filled or empty |
| `list` | a list; a queue with `across: true`, where `capacity` draws the free places and `columns` keeps them in one row; a stack with `up: true` |
| `table`, `code`, `terminal` | rows and columns, source, commands and their output |
| `graph`, `tree` | what depends on what; a node is a name or a ready part, `g.add(web, { from: 'db' })` |
| `sequence`, `lanes`, `ruler` | messages in their order, what several things do at the same time, a line of time or numbers with a `now` |
| `axes`, `bars`, `histogram` | a curve from which values are read, amounts side by side, how often |
| `formula`, `shapes`, `plane` | terms that move from line to line, proofs that turn and cut, vectors and matrices |
| `brace` | a name for a stretch of something |
| `value`, `zoom`, `custom` | see above |

## When it is not what you meant

| You see | Write |
|---|---|
| the first thing small, or beside the middle | the next one a sentence later; open a graph with two or three nodes, since it has its room from the start |
| a movement too quick to follow | `{ d: 3 }`, or more words after its function |
| a line that leaves on the far side, or goes round | the two next to each other in one row, or `link(a, b, { from: 'top', to: 'left' })` |
| a queue in two rows | `columns: 8`, and shorter words |
| lines in an S to a list that is still empty | `capacity: 3`, the places that it will need |
| three charts of one amount, which do not agree by eye | one drawing with one scale |
| the voice refuses a short line again and again | four words or more |
| a word said wrong | `film(title, { terms: { kubectl: 'cube control' } }, ...)` |

What onword lacks or draws badly: draw it with `custom()`, and propose an issue to the user. A part that several films need belongs in onword: `docs/making-a-part.md`.

## Done means

`make` proved the mp4, you looked at its sheet and at the strip of its movement, and every fact was checked. Say that nobody has listened to it, or that it has no voice. Whoever asked for the film decides where it is published.
