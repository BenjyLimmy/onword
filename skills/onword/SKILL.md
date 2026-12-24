---
name: onword
description: "Turns one JavaScript file, a narration with each picture change written at its word, into a narrated animated mp4. Use for any narrated animated film: 'make a video about X', a lesson film, an animated diagram with voice, or to change such a film."
---

# onword

You write one file: what is said, and at the word where something changes, the change. onword does layout, motion, voices, sound and subtitles. You never write a second, a coordinate, a size in px, an easing or a hex colour.

It needs the command `onword`. If that is missing, ask the user, then: `git clone https://github.com/BenjyLimmy/onword && cd onword && npm install && npm link && onword setup`. `setup` fetches a browser (about 200 MB) and names what else is missing. The documents named below are in that repository.

```js
import { film, say, ask, show, add, row, col, box, cells, link, pause } from 'onword';

// The viewer can say afterwards: a controller compares what is wanted with what is there, and makes what is missing.
export default film('Why a deleted pod comes back', { colours: { running: 'green', order: 'blue' } }, () => {
  const pods = cells(3, { columns: 1, label: 'pods of web', as: 'running', icon: 'cube', size: 'xl' }), you = box('you', { icon: 'person' });
  const order = link(you, pods), line = row(pods);
  show(line); // one thing first: what the first sentence is about

  say`Three copies of web are running. ${() => { line.add(you); add(order); order.send('delete', { as: 'order' }); pods.at(2).empty(); }}Now you delete one of them.`; // who acts comes when it acts, beside what it acts on; the message leads to the pod, then the pod goes
  say`A few seconds later, ${() => pods.at(2).fill()}a new one is there.`;
  ask`I only deleted. So who ${() => pods.at(2).mark()}made that one?`; // what the question is about is ringed

  const ctl = box('controller', { icon: 'loop', sub: 'wants 3' }), makes = link(ctl, pods);
  say`A program that never stops looking: ${() => { line.add(ctl, { before: pods }); add(makes); }}the controller.`; // a name comes alone, after what it explains
  say`It counts the pods, and it knows how many ${() => ctl.mark('wants 3')}you want.`;
  say`Delete one again, ${() => { order.send('delete', { as: 'order' }); pods.at(2).empty(); }}and only two are left.`;
  say`The controller ${() => ctl.set({ sub: 'wants 3, sees 2' })}sees the difference.`; // changes in its place
  say`So it ${() => { makes.send('create', { as: 'order' }); pods.at(2).fill(); }}creates a new one.`; // cause, then effect, in one function
  pause(1); // the sentence that matters most stands longest
  say`Now there are three again, ${() => ctl.set({ sub: 'wants 3, sees 3' })}and it has nothing to do.`;
});
```

## Work like this

Aim: ten commands a film.

1. **Decide before any code**: the question (the title), the answer in one sentence, the few things that carry it, and one row per sentence: what is said | what causes the change | what is different from now on. A row without a difference goes out, one with two becomes two. Does the right column tell the idea with the sound off? `onword patterns` lists short films to start from (few to many, a loop that feeds itself, two cases, ...), `patterns <name>` shows the code of one.
2. **Write the whole film in one go.** `onword parts <name>` shows a part's arguments, verbs and an example.
3. **`onword check film.js`** prints what stands there before it is spoken of, or comes with several others: a hint, you decide; then what refuses the film, the worst first, each with its line and a repair to paste; then remarks, which do not refuse; then the pace, a row for each step; last, how many problems are left. The voice speaks meanwhile: do not wait for it, `make` does.
4. **Mend all of it in one edit**, and check again until no problem is left. Read the pace as the viewer: what caused this, have I seen the result?
5. **`onword make film.js`** waits for the voice, checks with its real times, draws, adds sound and subtitles, and proves one mp4 beside the film file.
6. **Look once at the sheet**, one picture with a frame for each change, and one half way through each new picture; `make` prints its path. Does each frame show what is said? One edit, `make`, one look; after that mend only what contradicts the words.

| Command | Does |
|---|---|
| `check <f.js>` | `--all` every remark, `--story` what each sentence changes, and what still stands from before on the things it names: read that once before `make`, for a state that was not taken back contradicts the words |
| `make <f.js>` | `--out x.mp4` puts the film elsewhere. `--captions`, for where people watch without sound: `f.captions.mp4` with the words in a strip below the picture, 1920 × 1440 |
| `look <f.js> 12 14.5`, `--from 66 --to 68` | full-size frames at seconds; 12 frames of a stretch in one picture |
| `parts [name]`, `patterns [name]` | what can be shown; films to start from |
| `clean` | removes what was unused for 30 days |
| `setup` | fetches the browser, names what is missing |

`film(title, { theme: 'night' }, ...)`: the dark theme; `--night` and `--paper` on a command win. The built-in voice speaks English, on a Mac with Apple silicon, after a download of 8.7 GB: ask before `onword setup --voice`. `--voice none`: effects and subtitles, no speech. Another voice: `docs/voices.md`.

## What you decide

- **One question, one answer.** The case comes before its name and its rule. Two ideas are two films. A film may be long.
- **One step a sentence: cause, effect, rest.** A step is what one function sets going. Two verbs that both move something are two sentences; onword rests 1 s after each.
- **Name the thing, then change it at the verb**, with words left to say while it moves: a function at the last word makes a silence. Refused: over 2 s in which nobody speaks (`pause()` is on purpose), and words that go faster than 1,500 px a second.
- **Who talks to whom stands beside whom**, cause left, effect right. Only what goes, comes or joins travels; a state changes in place (`.as`, `.set`, `.out`, `.empty`, `.to`). What left does not come back. A new `show` only for a new subject; else `add` one thing.
- **One thing first, each other with the sentence that needs it.** A viewer reads everything that stands on the stage, also what nobody speaks of yet, and misses what is said meanwhile. So open with what the first sentence is about, and `add` the next at the word that says what it is or what it does. It is a story: who is there, what they do, what goes wrong. `check` tells what comes when.
- **One new name a sentence**, on the thing it belongs to, in the voice's words: one to three of them, never the sentence. At most 12 named things in a picture, better 8; the rest goes pale: `.out()`.
- **The picture says what is true now.** What is gone, full or refused looks so and stays so; what is over is taken back at the word that ends it. Pointing (`focus`, `mark`) is never the event.
- **Height is short.** A picture is drawn at full size up to 890 px: a box with icon and `sub` takes 290 (`beside: true` 170), a plain one 120, a line between two 100 (140 with words), a titled frame 130. So at most two boxes with the icon on top stand one above the other, three with `beside: true`, four plain.
- **Few first, then many**; draw a size, not its number; compare side by side.
- **A question (`ask`) is the one the viewer has now**, one to three in a film, about a thing that changes or is ringed at its word. Word it as a question, "Is web doing everything correctly?": the voice easily speaks "So web does everything right?" like a statement.
- **End in the picture of the question**, changed to the answer: no new name, no new picture. `pause(1)` after the sentence that matters most.
- A picture may stand still for 8 s of speech. Never add motion to pass a check. Sentences of 20 words or fewer, in spoken language.
- **`custom` only when the drawing is the idea** (a mechanism, a map): the check sees less in it, and each motion is yours to time.

## Time

- `` say`...` `` is the narrator, `` ask`...` `` the learner. A function inside runs at the word after it; at the end, when the line ends. Write code between two lines for what happens in the gap.
- **Changes in one function happen together. After a journey (`show`, `send`, `message`, `type`, `run`, `walk`) the next one waits for its arrival, and new parts or a new picture a second longer**: `makes.send('create'); pods.at(2).fill();` fills when the message lands. With `{ lands: true }` it sets out earlier and lands on its word.
- A count, a wave over many cells, a walk, a drawn curve last as long as the words up to the next function. For a new thing the others make room before its word; beside an `.as()` it comes after that.
- **The rests come by themselves**: after a sentence, longer after a line, a change of speaker, a question, 1 s after a step, 2 s at the end. A new picture at the first words of a sentence comes in the silence before it, together with what its function changed before `show`. `pause()` adds 1 s, `pause(2)` more. `` say.quick`...` `` leaves the 1 s out, for a quick series such as the rows of a table. What is shown before the first line is there on frame 0.

## Stage

- **Making a thing never shows it.** `show(layout, ...more)` replaces the picture: what is in both moves, new enters, absent leaves; a link stays while both its ends do, until `remove(link)`. What stays travels to its new place (where the way would be too long or lead over another thing, it goes out and comes in there), also into a layout or frame that is only made at that word (`pod.swap(old, row(web, heap))`). `add(x, ...)` and `remove(x, ...)` change the present one; what is added stands at the side, or below where the side has no room. What is changed before it is shown starts that way.
- `row(...)`, `col(...)`, `grid(columns, ...)`, `over(...)`, nested; options last: `gap: 'near'`, `align: 'start'`, `label: 'server'` (a titled frame; `.set({ state: 'ghost' })` when it is over), `as`. Columns side by side with equally many things stand level where that makes nothing longer; `lined: true` on their row: always, `false`: never. A layout is a part too: `.add(x)`, `.add(x, { before: y })`, `.insert(i, x)`, `.remove(x)`, `.swap(old, fresh)`, `.set({ label: 'pod' })` (the frame is drawn in then; `null` takes it away), `.fold()` into one box, `.unfold()`: folded, a link to a thing in it ends at the box, and what the layout `.hold()`s stays in sight.
- `all(a, b, c).as('x')`: a verb goes to each at the same word; the next one waits for all. `show`, `add`, `remove`, `focus` and layouts take it too.
- What a picture opens with stands large in the middle: `show(browser)` is enough, no `zoom`, no `show` for each step. Before the next thing comes, it makes the room for all that follows until the next `show`, in one move; then `add`, `insert`, `swap` and `remove` move nothing that is there. A picture that is nearly complete has its room from the start. What comes much later (8 s) may get its room in a second move, in the silence before its sentence. What goes leaves its place empty; `show` closes it up. A picture that is too large is drawn tighter; when that is not enough, an error names what to take out.
- `focus(a, b)` quiets the rest, but never what changes in that line or is named in it; `x.mark()` or `x.mark('text')` rings a thing or a piece. Both only point, and end with their line; `{ hold: true }` keeps them until the next one. **What is true from now on is a state and lasts**: `x.out()` (no longer counts: pale, in its place, until `.back()`; a line between two such things goes with them), `.as()`, `.set()`. `zoom(x)`, `zoom()`.

## Every part

- Options (an unknown one is an error): `as`, `label`, `size: 's' | 'm' | 'l' | 'xl'`, `state: 'ghost' | 'off' | 'busy' | 'ok' | 'no'`.
- `.to(new)`: its text, number, list, source or function becomes this; what stays the same stays or glides. `.set({ sub: 'x', state: 'ok' })`, `.as('wanted')`, `.as(null)`.
- `.at(key)` is a piece, by its text or place, **counted from 1**, `-1` or `'last'` from the end: `users.at([4, 'name'])`, `list.at('ivy')`, `list.at([-2, -1])`. A piece works wherever a part works: `link(front.at('gus'), page)`. A range has every verb that all its pieces have: `cells.at([2, 5]).fill({ as })`.
- `.hold(key)` / `.drop(key)`: small beside its owner, moves with it. A cell, an item, a bar or a word holds nothing: `brace(piece, 'words')`. `add(key, { from: [a, b] })`: a and b travel together and become it; `{ from: a, copy: true }` leaves a. An item taken from one part and pushed into another travels there.
- **Colours are meanings**, declared once per film with six hues (`blue green yellow red purple teal`): `colours: { request: 'blue', wanted: ['yellow', 'ivy'] }`. The words listed take it wherever they appear. Three meanings are plenty.
- **One quantity, many things**: `const k = value(2)`, then use `k` or `() => 3 * k.now` for any number, place or fill; `k.to(100)`, at its word `k.to(100, { d: 0.3 })`, `k.run(0)` (even pace to the end of the sentence). A number that changes keeps its place, and so do its sign, its unit and the words beside it.

| Part | Made with | Its own verbs |
|---|---|---|
| text, number | `text(s)`, `number(n or fn, { unit: 'row read\|rows read', digits })`; `%` and `°` stand close, `$ € £ ¥` before; decimals as written unless `digits` says | `.type()`; of a text `.mark('ivy')`, `.at('ivy')`: some of its words |
| box, icon | `box(label, { icon, sub })`; the icon stands above the name, with `beside: true` beside it, and the box is a third lower; `icon(name)` | `.at('Running')`, `.mark('Running')`, `.at('icon')`: its words and its icon are pieces |
| link | `link(a, b, ...more, { label, dashed })`: stops at each; goes round what is between; to itself; several side by side | `.send(x, { as, locked })`, `.reply(x)`: a string or any part; `{ refused: true }`: the receiver says no, it hits a shut door and falls off; `{ lost: true }`: it falls off half way; when nobody answers, the sender `.set({ state: 'busy' })`; a link that was not shown comes for it and goes when the line ends, unless `{ stay: true }`; `.cut()` (what is sent then is lost), `.mend()`, `.set({ label })`, `.swap(old, fresh)` gives the line to another part. A message ends inside its receiver, on the very cell or item where the line ends at one. `list.push(x)`, `list.to([...])` or `item.to(x)` with the same words right after `.send(x)` in one function: it goes on into its place |
| cells | `cells(n, { columns, icon, label })`: many equal things, counts as one | `.fill(k, { as, order: 'scatter', except: 47 })` (k may be a value), `.empty()`, both also on `.at(i)`; `.to(n)`: there are n now, new ones gather round those that are there; `.keep([4, 6])`; `.most(4)` a wall after the fourth, `.least(3)` a line under the first three. Always square, one size in a picture |
| list | `list([...], { across, up, index, capacity, columns })`: list, queue, stack (`up`), array; `'...'` draws a gap; too long for the frame, it goes on in a next line | `.push(x, { as })`, `.keep([8, 13])` or `.keep('ivy', 'zoe')`: the others leave, the rest closes up in the middle; `.pop()`, `.shift()`, `.insert(i, x)`, `.put(5)` at the place of its number (before it stay places to mark and fill, as `null` in `[1, null, 3]`), `.swap(i, j)`, `.sort(by?)`, `.to([...], { as })`, `.walk(i, j, each?)`; `.split(3)` gives the new list, `.split(3, 6)` both new ones; `.at([2, 4])` |
| table | `table(headers, rows)`; the row `'...'` stands for rows left out | all verbs of a list, on rows; `.at(4)`, `.at('name')` a column, `.at([4, 'name'])`; `.sort('name')`; `.copy('name', 'row')` gives a list of `ivy → 4` whose items come out of the table when it is shown |
| code | `code(lang, src, { label, size })`: `label` is the title bar; declared words are coloured there too | `.type()`, `.at(x)`, `.mark(x)`: x is a text, a line or `[from, to]`; `.at(text, 2)` the second one. A piece follows its text through `.to()`; `□` in the source is an empty place |
| terminal | `terminal(title?, { prompt })` | Without a title it is called after its command. `.run(cmd, output)`: text or a table; without output the program keeps running and `.print(s)` adds to it. Only printed to, it is a log without a prompt |
| graph, tree | `graph({ a: ['b', 'c'], b: { d: 'words' } }, { direction: 'right', 'down' or 'round', align: 'start', arrows: 'back', rows: { main: 'c' }, nodes: { a: part or { icon, as } } })`: `arrows: 'back'` points each arrow at the parent, `arrows: false` draws plain lines (friends, wires), `rows` names the row a node stands in; `tree(root, [children])`; a node is a label or any part | `.at('a')`, `.at('a', 'b')` the line: `.send .reply .cut .mend .from(piece)`; `.add(node, { from, to, between, label, as })`, `.connect(a, b)`, `.disconnect(a, b)`, `.remove(a)`, `.move(a, { from })` with all that follows it; `{ leave: true, names, as }` leaves the old ones, pale, and makes new ones; `.row(name, key)`, `.split(a, name or place)`, `.walk([keys], each?)`, `.send(x, [keys] or several ways)`, also `refused` or `lost`, `.open(a, inside)`, `.close(a)` |
| sequence | `sequence([a, b, c])`: parts already on stage become the lane heads | `.message(a, b, x, { as, locked, lost })`, `.reply(x)`: answers the newest message that has no answer yet, `.note(a, s)`; each returns what it made |
| ruler | `ruler({ from, to, unit, ticks, now })`: number line or timeline, also `'09:30'` | `.put(part, place)`, `.span(a, b, label)`, `.event(place, label)`: a place is a number or a function; a label of a span too, of its length: `` (n) => `${n} s left` ``; `.to(now)`, `.set({ from, to })` zooms |
| lanes | `lanes([['web', [0, 10, 'runs', { as, ends: 'exit 0', ahead }]], ...], { to: 60, unit: 's', now })`: what several things do over one time | `.to(now)`, `.set({ to })` zooms, `.bar('web', 10, 20, 'waits')`, `.at('web')` |
| bars | `bars({ a: 3, b: 5 }, { unit, max })` or `bars([5, 2, 8])`, an amount that is not known yet is `null`, not 0; `histogram({ from, to, unit, step, counts, data })`; `label` stands under the line | `.at('a').to(9)`, `.push({ c: 2 })`, `.insert(1, { c: 2 })`, `.keep('a', 'b')`, `.sort(by?)`, `.swap(i, j)`, `.to({...})`; `.drop(value, count)` or `.drop([values])`, `.at(value)`, `.at([from, to])`, `.span(from, to, 'the tail', { as })` |
| axes | `axes({ x: [0, 6], y: [0, 36], xLabel, yLabel, xUnit, yUnit, ticks, xTicks, yTicks })`; ticks: `false`, a list or `{ 5: 'crash' }` | makes pieces, shown with `add`: `.curve(fn or [[x, y], ...], { from, to, upTo, label })` (`.to(fn)` bends it; what was drawn stays when `upTo` goes back), `.level(1000, '1 core')` a line with a name, `.dot(x, { on, y, show, drop })`, `.line(p, q)` (`.slope`; the tangent when p meets q), `.step(p, q, { across, up })` (words, or `false` for no number), `.steps([50, 75, 87.5])` along the last curve, `.span(80, 100, { label: 'free', as })` a stretch of an axis, its ends may be a value, `.area(a, b, { under, over })` (`.total`; `over`: between two curves), `.points(data)`; `.at(x, y)` is a place: `.put(part)`, `.hold(part)`, a link; `.to({ x, y })` another window, `.to({ yTimes: 60, yUnit: 's' })` the same picture in another unit |
| shapes | `shapes()`: shapes in one unit; shown with `add`: `g.square(3, { at, corner, as, label })`, `.rect(w, h)`, `.circle(r)`, `.polygon(points)`, `.segment(p, q)`, `.sector(r, from, to)`, `.tiles([1, 2, 3])`, `.write('= pi *', [x, y])` | `.move(dx, dy)`, `.moveTo(x, y)`, `.turn(deg)`, `.copy(n, { turn, by, as })`, `.label('top', 'a')`, `.fill()`, `.cut(n)`; a circle: `.cut(8)`, `.open()`, `.lay()` its slices side by side, `.fold()`; proofs: `circle.js`, `pythagoras.js`, `staircase.js` in `examples/` |
| plane | `plane(range)` | `.vector(x, y, { from, show })`, shown with `add`; `.apply([[a, b], [c, d]])` goes on from where it is, `.to(matrix)` goes to one; `.matrix`, `.det`; `.at(x, y)` a place that goes along |
| formula | `` formula('(25 - 9) / (5 - 3) = 8') `` or TeX with `String.raw`; `\name{...}` uses a declared colour, only for as long as the source says it; a value is given by name, `formula('0.99^k', { k })` | `.to(src, { k, from: [parts] })`: equal terms glide, left to right, new ones fly in from the parts, which stay; `add(f, { from, copy: true })`; `.at('h', 2)`; `.cancel('9')` |
| brace | `brace(x, 'three copies', { side })`, over pieces `list.at([2, 4])` or several parts `brace(a, b, 'words')` | `.over(...)` slides to others, `.to('words')` |

Icons: `onword parts icon` lists them. When no part fits, `custom({ w, h, name, state: { angle: 0 }, places: { r: [x, y, w, h] }, draw(pen, s, { ease, mix }) {...} })`: numbers in `state` move with `.to({ angle: 2 })`, `.to({ a: 1 }, { b: 1 })` one after the other, a `value()` there is followed; `.at('r')` is a place to mark, brace, link and take a term from; `pen.write('pi r^2', x, y)` has the face of `formula`; `onword parts custom` shows the pen. A part that several films need belongs in onword: `docs/making-a-part.md`

## When something is wrong

- A word said wrong: `check` and `make` name it and what was heard. Write its sound into the film, `film(title, { terms: { kubectl: 'cube control' } }, ...)`. Write names, ids (`4e2`) and Kubernetes quantities as usual: the built-in voice says `512Mi` as "512 mebibytes", `100m` as "100 millicores" (`5m` only in a line that names CPU or cores). Never spell letters with spaces.
- onword lacks something or draws it badly: use `custom()` and propose an issue to the user. In a clone, mend it there, with a test.

## Done means

`make` proved the mp4; you looked at its sheet; every fact was checked. Say that nobody has listened to it, or that it has no voice. Publishing it is the decision of the person who asked.
