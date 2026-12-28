# Reference

What a film file can import from `onword`. `onword parts <name>` prints the same texts in a terminal, and `onword parts icon` the names of all icons.

## The film

```js
import { box, film, say, show } from 'onword';

const settings = { colours: { ready: 'green' }, terms: { kubectl: 'cube control' } };

export default film('A server', settings, () => {
  const server = box('server');
  show(server);
  say`Now the server ${() => server.as('ready')}is ready.`;
});
```

`colours` gives a meaning one of six hues: `blue`, `green`, `yellow`, `red`, `purple`, `teal`. A part takes it with `as: 'ready'`, and a list such as `wanted: ['yellow', 'ivy']` colours these words wherever they appear, in lines of code too. Words together win over one of them (`open: ['red', 'not sent']`), and a word behind "not" or "no" keeps the colour of its text. `terms` tells the voice how to say a word, or words together: `'been read': 'been red'` leaves every other "read" as it is. `sounds: 'named'` leaves of all effects only those that have `{ sound: ... }` in their cue, and the one of what fails, `state: 'no'`: for a long film whose parts sound at every step. What fails is heard by itself, so a drawing that shows the same needs no `sound` beside it; a second one that fails in the same way is silent with `{ sound: false }`, the last argument of `.set()`, and of `.to()` and `.jump()` of a board or a drawing. `theme: 'night'` is the dark one. `rest: 1.4` lets every picture stand still for 1.4 s before it goes, see [the rests](timing.md#the-rests). All can be left out.

A long film is written in several files, one function for each `part()`. Every part makes its own boxes; what two parts share is an argument.

```js
// film.js
import { film } from 'onword';
import { cost } from './parts/cost.js';
import { need } from './parts/need.js';
import { settings } from './settings.js';

export default film('A queue', settings, () => {
  need();
  cost();
});

// only-cost.js, with the same imports, to try one of them alone
export default film('What does it cost?', settings, cost);
```

`check`, `look` and `make` tell a line of such a file as `line 8 of parts/cost.js`. What a function does that several places call is told at the line that called it, with the way there: `line 8 of parts/cost.js (through kit.js:6)`. The voice keeps each line by its words, so nothing is spoken again when a part moves to another file.

| Function | Does |
|---|---|
| `` say`...` `` | A line of the narrator. A function inside it runs at the word after it, or at the end of the line |
| `` say.quick`...` `` | The same without the second of rest after a change, for a quick series |
| `` ask`...` `` | A line of the learner, the second voice; its subtitles begin with a dash |
| `rest(n)` | The picture stands still for `n` seconds, 3 without a number, before anything changes: from when everything in it stands. What is said meanwhile counts, so only what is missing is added |
| `pause(n)` | Nobody speaks for `n` seconds, 1 without a number, from the last word or movement on, while something flows or a sentence sinks in. Before a new picture and before the other voice some pass anyway: a pause that is no longer adds nothing, and `check` notes it with how long the picture stands still there |
| `think(n)` | `n` seconds, 3 or more, 5 without a number, in which nobody speaks and the viewer finds the answer. A pause sign shows how much of them is left, in one corner for the whole film, the one that is free most often: keep 190 px free there. The next picture comes when they are over |
| `part('What does it cost?', { found: 'a look now and then' })` | A new part of the film: a card with the titles of all parts, this one in a frame, and a rest. `found` is what the part comes to, in a few words: the card of the next part shows it, and `check` notes one that no card shows, that of the last part. The mp4 has a chapter for each part. `{ list: false }`: the card has the number and the title of this part alone, for a film of many parts: from the fourth on the list tells little that is new. What the part before `found` stands there first, large under its title, for 1.2 to 2.6 s by the number of its words. `{ number: false }`: the title without its number |
| `show(a, b, ...)` | Replaces the picture. What is in both moves to its new place. `show(a, { again: true })`: it comes back on purpose, also as it was when it left, and `check` does not remark on it |
| `add(a, ...)`, `remove(a, ...)` | Changes the picture that is there. `add(x, { from: a })`: a becomes x; words of a text, code, box, list or table leave their place there empty, go to the same words in x, and the rest of x comes round them. `{ from: [a, b] }`: each goes to its own place; `copy: true` leaves them where they are too |
| `focus(a, ...)` | The rest goes pale until the line ends |
| `zoom(a)`, `zoom(pic.at('town'))`, `zoom()` | Goes close to a part or to a place of a drawing, and back: `zoom(a, 8, { d: 3, keep: [map] })`, see [zoom](#zoom) |
| `all(a, b, ...)` | One name for several parts: `all(a, b).as('found')` |

Making a part does not show it: `show` and `add` do.

## What every part has

| Option or verb | Does |
|---|---|
| Options | `as` (a colour by its meaning), `label`, `size: 's'`, `'m'`, `'l'` or `'xl'`, `state: 'ghost'`, `'off'`, `'busy'`, `'ok'` or `'no'` |
| `.as('found')`, `.as(null)` | Takes a colour, gives it back |
| `.to(new)` | Its text, number, list or source becomes this. What stays the same stays or glides. Of some words, `file.at('80').to('443')`, only these change, also when they have gone elsewhere and left a gap |
| `.set({ sub: '3 left' })` | Changes options. `.set({ state: 'no' }, { sound: false })` makes no sound |
| `.at(key)` | A piece of it, by its text or its place, counted from 1, or `-1` from the end. A piece works wherever a part works |
| `.mark()`, `.mark('text')` | A ring round it, or round a piece, until the line ends. `{ hold: true }` keeps it |
| `.out()`, `.back()` | Goes pale because it no longer counts, with a trace of its colour, and comes back |
| `.reset()` | As it was when it was first shown: its colour, state, words, items and places, a line that was cut, and all that is in it. `all(a, b).reset()` does it for several, before a scene runs again. A `value()` goes back with `.to()` |
| `b.layOn(a)`, `b.liftOff()` | b goes onto a like a clear sheet: what is the same at the same place becomes one, what differs is seen on itself. Its place stays empty until it goes back there. Then take out what differs (`add(x, { from: b.at('4') })`) or `remove(b)`: one is left |
| `.hold(part)`, `.drop(part)` | Keeps something small beside it, which moves along. A part that is held elsewhere travels here; `{ copy: true }` leaves one there. For a whole part, a node of a graph, a row of lanes, and a place, a dot or a vector in a plot; at any other piece, `brace(piece, 'words')` or `link(piece, part)` |

A number, a place or a share can also be a [`value`](#value) or a function of one.

The texts below are those that the parts carry in `src/parts/`. The pictures are cut to what is in them; the picture of a film is always 1920 × 1080. `onword make film.js --captions` adds a strip of 360 px below it for the words being said.

<!-- written by scripts/pictures.js -->

## Words and things

### box

`box(label, { icon, sub, as, size, state, beside: true })`: a thing with a name; sub is a second line. The icon stands above the name; `beside: true` puts it beside it, and the box is about half as high. Size `'s'`, and any box that is held or heads a lane, has it beside the name anyway. `.set({ sub, icon })`, `.to(label)`. Its pieces are its words: `.at('Running')`, `.mark('Running')`, and `.at('icon')`

```js
box('server', { icon: 'server', sub: '10 ms' });
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/box-dark.webp">
  <img src="media/parts/box-light.webp" alt="What the example of box draws" width="640">
</picture>

### icon

`icon(name, { label, size, as })`

```js
icon('key', { as: 'secret' });
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/icon-dark.webp">
  <img src="media/parts/icon-light.webp" alt="What the example of icon draws" width="640">
</picture>

### text

`text(s, { size, as, align: 'left' })`: words on the ground; a line break in s is a line break on screen. `.to(s)`: words that stay glide to their new place. `.type()`: written on (nothing of it is there before). Its words are pieces: `.mark('ivy')`, `.at('ivy')`

```js
const title = text('Which row is ivy?', { size: 'xl' }),
  said = text('one row at a time');
say`A question ${() => {
  show(title);
  title.type();
}}like this looks harmless.`;
say`The table ${() => show(said)}has no order, so it reads every row.`;
say`Even page ${() => said.to('one page at a time')}by page that is slow.`;
say`An index ${() => said.to('three pages in all')}needs only three.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/text-dark.webp">
  <img src="media/parts/text-light.webp" alt="What the example of text draws" width="640">
</picture>

### number

`number(n, { unit: 'row read|rows read', digits, size, as })`: n may be a function or a `value()`. unit: one word, or `'one|many'`; `'%'` and `'°'` stand close, `'$'` stands before. `.to(n)` counts there while the words about it are said

```js
const read = number(0, { unit: 'row read|rows read', size: 'xl' });
show(read);
say`Without an index ${() => read.to(1000000)}the database reads every row there is.`;
say`With one, ${() => read.as('good').to(3)}it reads three.`;
const n = value(1),
  quick = number(() => 100 * 0.99 ** n.now, { unit: '%' });
say`Ask one server ${() => show(row(number(n, { unit: 'server|servers' }), quick))}and it is nearly always quick.`;
say`Ask a hundred, ${() => n.to(100)}and it is quick once in three.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/number-dark.webp">
  <img src="media/parts/number-light.webp" alt="What the example of number draws" width="640">
</picture>

### link

`link(a, b, ...more, { label, dashed, as, from: 'top', to: 'left' })`: a line from a to b, on to each of the others; an end may be a piece, `list.at(2)`. from, to: the sides at which it leaves and ends. `.send(x, { as, locked, stay, refused, lost })` and `.reply(x)`: a word or any part travels along it; for a reply the arrowhead is at the other end. What the same function then does to the receiver says how it arrives: what it writes or adds there comes out of the message; if the receiver goes out, fails or leaves, the message strikes it, and what then brings it back is seen a moment later; else it goes in. `.reply(link.send(x))` sends it back. A link that was not shown comes for it and goes with the line of the narration, unless `stay: true`. Over different links they leave together, over the same one after the other; with `lands: true` it sets out earlier and arrives at its word. `refused: true`: it hits a shut door and falls off. `lost: true`: it falls off half way, and nobody knows; the sender then waits: `.set({ state: 'busy' })`. `.cut()` breaks the line, what is sent then gets lost; `.mend()`. `.flow(2)`: small marks from now on, two a second; `.flow(0)` ends it. `.flow(2, { as, served: 1, d })`: the receiver takes one a second, the others wait before it, in a line. `link.waiting`, `link.served`, `link.lost`: how many. `size: 's'`, `'m'`, `'l'`. When the receiver is ended (`.out()`, `'ghost'`, `'no'`), what is on its way gets lost, and no more set out until it is back; with `refused: true` they are refused there

```js
const shop = box('shop'),
  bank = box('bank');
const asks = link(shop, bank, { label: 'asks', as: 'request' }),
  answers = link(bank, shop, { label: 'answers' });
const both = row(shop);
show(both);
say`A customer pays in a shop. ${() => {
  both.add(bank);
  add(asks);
}}The money is at the bank.`;
say`So the shop ${() => asks.send('19.90', { as: 'request' })}asks for the money.`;
say`The bank ${() => {
  add(answers);
  answers.send('paid');
}}says yes, and the shop hands over the goods.`;
say`Too much ${() => asks.send('1,990', { as: 'failed', refused: true })}is refused at the door of the bank.`;
say`And if the question ${() => {
  asks.send('19.90', { as: 'failed', lost: true });
  shop.set({ state: 'busy' });
}}gets lost, the shop waits.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/link-dark.webp">
  <img src="media/parts/link-light.webp" alt="What the example of link draws" width="640">
</picture>

### brace

`brace(x, 'three copies', { side: 'bottom'|'top'|'left'|'right', size, as })`: a name for a part, for pieces of one, `brace(list.at([2, 4]), 'words')`, or for several parts side by side, `brace(a, b, 'words')`. The words may be a function: `brace(x, () => k.now + ' left')`.

Show it with `show()` or `add()`. It keeps to them while they move and grow. `.to('other words')`, `.over(list.at([4, 6]))` slides to other pieces.

```js
const word = list([...'unbreakable'], { across: true });
show(word);
const part = brace(word.at([1, 2]), 'not');
say`Take ${() => add(part)}the beginning of the word.`;
say`Then ${() => {
  part.over(word.at([3, 7]));
  part.to('what you do');
}}the middle.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/brace-dark.webp">
  <img src="media/parts/brace-light.webp" alt="What the example of brace draws" width="640">
</picture>

## Rows, columns, grids

### row

`row(...parts, { gap: 'near'|'none', align: 'start'|'end', lined, label, size })`; `.add(x, { before })` `.insert(i, x)` `.remove(x)` `.swap(old, fresh)` `.fold()` `.unfold()`; `.set({ label })` draws a frame round it, with label as its title; `size: 'l'` makes the title larger. `lined: true`: columns in it with equally many things stand level, also where that makes the picture larger, by their middles or as align says; false: never

```js
row(box('a'), box('b'));
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/row-dark.webp">
  <img src="media/parts/row-light.webp" alt="What the example of row draws" width="640">
</picture>

### col

`col(...parts, { gap: 'near'|'none', align: 'start'|'end', label })`; the verbs of row

```js
col(text('one'), text('two'));
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/col-dark.webp">
  <img src="media/parts/col-light.webp" alt="What the example of col draws" width="640">
</picture>

### grid

`grid(columns, ...parts, { gap, label })`

```js
grid(2, box('a'), box('b'), box('c'), box('d'));
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/grid-dark.webp">
  <img src="media/parts/grid-light.webp" alt="What the example of grid draws" width="640">
</picture>

### over

`over(...parts)`: on top of each other

```js
over(cells(9), text('nine'));
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/over-dark.webp">
  <img src="media/parts/over-light.webp" alt="What the example of over draws" width="640">
</picture>

## Things that hold others

### cells

`cells(n, { columns, icon, label, as })`: n equal things (servers, requests, bytes) that count as one. `{ rows: 4 }` in place of columns: counted down the columns, so that they fill from the left end; `{ count: 'workers' }`: how many they are stands beside them.

`.fill(k, { as, order: 'scatter', except: 47 })` fills the first k, one after the other while the words are said; k may be a `value()`: as it goes, places fill and empty again, but what was filled in another colour before keeps it until its turn comes, so `.fill(30, { as: 'yours' }).fill(k, { as: 'rent' })` shows one amount in two parts. `.empty()` leaves empty places. `.as()` colours all of them, `.at(7).as()` one.

`.at(7)` or `.at([2, 5])` from 2 to 5: `.as()` `.fill()` `.empty()` `.out()` `.mark()`. `.to(5)`: there are five now; a crowd gathers round those that were there, as fast as a `number()` counts that is told the same. `.keep([2, 5])`: only these stay, and close up in the middle. `.most(4, { as })`: a wall after place 4, no more may be filled; `.least(3, { as })`: a line under the first three, so many must stay filled; `.most(5)` moves it, `.most(null)` takes it away. `.part(12)`: the first 12 go apart from the others, each group with its number; `{ wall: true }`: a wall comes between; `.part(null)`: together again. `.reset()`: as at first.

Always square; cells that are seen together are equally large, and shrink and grow together. `size: 's'|'m'|'l'|'xl'` asks for one; check says when there is no room for it, and what takes it.

```js
const page = cells(100, { columns: 10, label: 'one page, a hundred servers' });
show(page);
say`Ninety-nine ${() => page.fill(100, { as: 'quick', order: 'scatter', except: 47 })}answers come back, one by one.`;
say`One of them ${() => page.at(47).as('slow').mark()}is late, and the page waits for it.`;
say`Load it again: ${() => page.reset()}everything starts over.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/cells-dark.webp">
  <img src="media/parts/cells-light.webp" alt="What the example of cells draws" width="640">
</picture>

### list

`list([...], { label, as, across, up, columns, index, capacity })`: a list; with across an array or a queue, with up a stack that grows upwards.

More items than fit the frame go on in a next line; `columns: 6` says how many stand in one line (without across: how many lines).

`'...'` is a gap; null is a place that waits: `list([1, null, 3])`. `.put(5)` stands at the place of its number, or `.put('late', { at: 3 })`; the places before it wait, to be marked and filled. `index: 0` or 1 numbers the places from there; `capacity: 6` draws the empty places too.

`.push(x, { as })` `.insert(i, x, { as })` add; x: a word, an item of another list (it moves), pieces of a table (copies fly out). `.pop()` `.shift()` take out and return it, so `b.push(a.shift())` moves it.

`.to([...], { as })` and `.sort()`: what stays glides to its new place, what is new has the colour as. `.swap(i, j)`. `.walk(i, j, (n) => ...)`: the mark goes along until the next cue.

`.split(2)` cuts after item 2 and returns the rest as a new list next to it; `.split(3, 6)` returns both. `.keep([2, 4])`: only these stay, the others leave, and the rest closes up in the middle; `.at(5).out()` only makes one pale. `.at(2)`, `.at('job')`, `.at(-1)`, `.at([2, 4])` from 2 to 4.

```js
const queue = list(['job 1', 'job 2', 'job 3'], { across: true, label: 'queue', capacity: 5 });
const done = list([], { label: 'done' }),
  both = col(queue);
show(both);
say`A new job joins ${() => queue.push('job 4')}at the end.`;
say`The worker takes ${() => {
  both.add(done);
  done.push(queue.shift());
}}the first one, and ${() => queue.at(1).as('next')}the next moves up.`;
say`It looks at ${() => queue.walk()}every job that waits.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/list-dark.webp">
  <img src="media/parts/list-light.webp" alt="What the example of list draws" width="640">
</picture>

### table

`table([headers], [[row], ...], { label, as })`: rows of words and numbers; `'...'` as a row stands for rows left out. `'\n'` in a word begins a second line in its cell.

`.at(4)` a row, `.at('city')` a column, `.at([4, 'city'])` or `.at('ivy')` a word: each takes `.as()` `.mark()` `.to()`, and link, focus.

`.push([row], { as })` `.insert(i, [row], { as })` `.pop()` `.shift()` `.swap(i, j)`. `.keep([2, 4])`: only these rows stay. `.walk(1, 9, (n) => ...)`: the mark goes from row to row until the next cue.

`.to([[row], ...])` and `.sort('name')`: rows are known by their first word and glide to their new place.

`.copy('name', 'row', { label, as })`: a list of `'ivy → 4'`, not shown yet; when it is shown the words come out of the table.

```js
const users = table(
  ['row', 'name', 'city'],
  [
    [1, 'mia', 'Oslo'],
    [2, 'cho', 'Lima'],
    [3, 'ivy', 'Cairo'],
  ],
  { label: 'users' },
);
show(users);
say`To find Ivy it reads ${() => users.walk(1, 3)}every row, one after the other.`;
say`This one ${() => users.at(3).as('wanted')}is hers.`;
const index = users.copy('name', 'row', { label: 'index' });
say`So keep ${() => show(row(index, users))}a copy of every name with its row number, and ${() => index.sort()}sort it by name.`;
say`Hal signs up: ${() => users.push([4, 'hal', 'Accra'])}one more row, ${() => index.insert(2, 'hal → 4')}and one more line in the copy.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/table-dark.webp">
  <img src="media/parts/table-light.webp" alt="What the example of table draws" width="640">
</picture>

### code

`code(lang, src, { label: 'server.js', size, as })`: neutral ink, only the film's declared words coloured; common indentation is taken off, rows over 64 letters go on below. `.to(src)`: lines and words that stay glide to their new place. `.type()`: written letter by letter (nothing of it is there before). `.at(x)`, `.mark(x)`: x is some text (`'replicas: 3'`; `.at('user', 2)` the second one), a line (3) or lines (`[3, 5]`); a piece follows its text through `.to()` and takes `.as('wanted')`. □ in the text is an empty place, a narrow `box: 'http://□:80'`; it takes a colour like a word, `{ missing: ['yellow', '□'] }`, and `.to()` fills it

```js
const file = code('yaml', 'kind: Deployment\nspec:\n  replicas: 3', { label: 'web.yaml' });
say`You write down ${() => {
  show(file);
  file.type();
}}what you want to have.`;
say`The kind ${() => file.mark(1)}says what it is, and ${() => file.at('replicas: 3').as('good')}this is how many.`;
say`For more of them ${() => file.to('kind: Deployment\nspec:\n  replicas: 5')}you change one number.`;
say`And a name ${() => file.to('kind: Deployment\nname: web\nspec:\n  replicas: 5')}goes in above it.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/code-dark.webp">
  <img src="media/parts/code-light.webp" alt="What the example of code draws" width="640">
</picture>

### terminal

`terminal(title?, { prompt: '$' })`: the title is the name of the machine; without one the window is called after the command that runs. `.run(cmd, output)`: the command is typed, then the output comes line by line: a text of one or more lines, or a table `[['NAME', 'READY'], ['web-1', '1/1']]`; without output the program keeps running and `.print(s)` adds what it says. A window that is only printed to is a log, without a prompt. It scrolls when it is full (11 rows). `.at('web-1')`, `.mark('web-1')`: the newest line that begins with it, or else that text in the newest line that has it; `.at(2)` the second line

```js
const laptop = terminal('laptop');
show(laptop);
say`Ask what is running, ${() =>
  laptop.run('kubectl get pods', [
    ['NAME', 'READY'],
    ['web-1', '1/1'],
    ['web-2', '0/1'],
  ])}and you get a list.`;
say`The second one ${() => laptop.mark('web-2')}is not ready.`;
say`What it says itself ${() => laptop.run('kubectl logs web-2 --follow')}is in its log. ${() => laptop.print('waiting for the database')}It waits.`;
say`And then ${() => laptop.print('ready')}it is there.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/terminal-dark.webp">
  <img src="media/parts/terminal-light.webp" alt="What the example of terminal draws" width="640">
</picture>

## How things hang together

### graph

`graph({ a: ['b', 'c'], b: { d: 'words on the line' } }, { direction: 'right'|'down'|'round', align: 'start', arrows: 'back', rows: { main: 'b' }, nodes: { a: box('a') or { icon, as } } })` places itself, with room from the start for what comes later; `align: 'start'` keeps a branch in its own lane (a git history): the first child goes straight on, or the one added with `straight: true`; `arrows: 'back'` turns the arrows round (a commit to its parent), `arrows: false` draws plain lines; rows writes a name before the row of a node, and `.row('main', 'd')` moves it to another one.

`.at('b')` is a node, by the words it came with, `.at('a', 'b')` the line between two: `.as()` `.set({ label })` `.mark()`, and `.send(x)` `.reply(x)` `.cut()` `.mend()` `.from(piece)` on a line.

`.add('e', { from: 'b', to: 'd', as, icon, label })` or `.add('e', { between: ['a', 'b'] })`; from may be a piece of a node, `list.at(2)`, and the line then starts there `.connect(a, b, { label, dashed, as })` `.disconnect(a, b)` `.remove('e')` `.split('b', 'b2')` a node beside the old one, with the same lines into it.

`.move('d', { from: 'c' })` hangs a node, and all that follows it, on another one; with `leave: true` the old ones stay, pale, and copies go there (a rebase): d', or `names: ['x', 'y']`, in the colour as. `.walk(['a', 'b'], each?, { as })` leaves a trail.

`.send(x, ['a', 'b', 'd'], { as, locked, refused, lost })` goes from node to node, `[[...], [...]]` on several ways at once; `.open('b', graph({...}))` shows what is inside a node, `.close('b')`.

```js
const site = graph({
  browser: 'balancer',
  balancer: ['web 1', 'web 2'],
  'web 1': 'database',
  'web 2': 'database',
});
show(site);
say`A page ${() => site.send('GET /', ['browser', 'balancer', 'web 1', 'database'], { as: 'request' })}goes through one of two servers.`;
say`Then ${() => {
  site.at('web 1').as('dead');
  site.at('balancer', 'web 1').cut();
}}one of them dies.`;
say`The balancer ${() => site.send('GET /', ['browser', 'balancer', 'web 2', 'database'], { as: 'request' })}sends every page to the other.`;
say`And a new one ${() => site.add('web 3', { from: 'balancer', to: 'database' })}takes its place.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/graph-dark.webp">
  <img src="media/parts/graph-light.webp" alt="What the example of graph draws" width="640">
</picture>

### tree

`tree(root, [children], { direction: 'down'|'right' })`: a child is a name, a part or another tree, and the children stay in this order. It can do all that a graph can.

`.split(page, 2)` on a node that is a list cuts it after its second item; the rest becomes the next node, under the same parent.

```js
const root = list(['fay', 'mia'], { across: true });
const pages = [
  ['ada', 'ben'],
  ['fay', 'gus', 'ivy', 'kim'],
  ['mia', 'pia'],
].map((names) => list(names, { across: true }));
const index = tree(root, pages);
show(index);
say`Hal ${() => index.send('hal', [root, pages[1]], { as: 'search' })}belongs on the second page.`;
say`But that one is full, so it ${() => index.split(pages[1], 2)}splits in two.`;
say`The page above ${() => root.insert(2, 'ivy')}gets a signpost for the new one.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/tree-dark.webp">
  <img src="media/parts/tree-light.webp" alt="What the example of tree draws" width="640">
</picture>

### sequence

`sequence([a, b, c])`: parts already in the picture become the heads of the lanes (a word makes a new box). `show(it)` and they rise; show the old picture again and they go back. `.message(from, to, x, { as, locked, lost })`: x is a word or a part; the arrow runs, and what is written after it waits until it has arrived. What ends its receiver in the same function strikes it. `.reply(x)` answers the newest message that has no answer yet (dashed). `.note(a, 'remark')` on a's lane. Messages stay in their place; the newest is bright. All of them return the message, for focus, mark and `{ from: it }`. Ten messages fit; a second sequence over the same parts keeps the lanes and starts with no messages

```js
const browser = box('browser', { icon: 'browser' }),
  proxy = box('proxy'),
  server = box('server', { icon: 'server' });
const map = row(browser),
  talk = sequence([browser, proxy, server]);
show(map);
say`Your browser visits ${() => map.add(server)}a server. ${() => map.add(proxy, { before: server })}Between them stands a proxy.`;
say`Now watch ${() => show(talk)}what they say over time.`;
say`The browser asks ${() => talk.message(browser, server, 'GET /')}past the one in between. Then ${() => talk.reply('page')}it gets its answer.`;
say`A secret ${() => talk.message(browser, server, 'password', { locked: true })}goes locked. Nobody ${() => talk.note(proxy, 'cannot read it')}on the way can read it.`;
say`And one ${() => talk.message(server, browser, 'news', { lost: true })}never arrives.`;
say`That was ${() => show(map)}all of it.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/sequence-dark.webp">
  <img src="media/parts/sequence-light.webp" alt="What the example of sequence draws" width="640">
</picture>

### system

`system('title', { API: { icon, runs: ['a line', 'the next'] }, PostgreSQL: { icon, holds: { uploads: 'PENDING' } }, queue: { icon, holds: 2 }, relay: { icon } }, { ways: { 'a line': 'uploads', queue: 'relay' } })`: programs with their lines, stores with what they hold (named places, or so many free ones) and what only passes it on, from left to right in the order in which something goes on. A line's way goes below a store in between. `show(it)` fills the width; `show(col(a, b))` puts two under each other, with what has one name in both at one x. Another order of the lines is a second system: const all = `col(a)`, then `all.swap(a, b)`; the columns stay. `.run('a line', x, { as, state })`: it and those before it have run, and x is written where its way leads. `.send(x, ['queue', 'relay'], { as, state, copy })`: x goes from the first to the last; with one name from outside; `copy: true` leaves it in the first too. `.at('API').set({ state: 'no' })`: dead, with a red line below the last line that ran, and the ways after it dashed; `.at('API').reset()` starts a fresh one. `.at('uploads').to(x)`, `.set({ state: 'ghost' })`: not sure yet, as before COMMIT. `.at('queue').at(1)` is its first free place. A name that occurs `twice: 'PostgreSQL/uploads'`. `.add('outbox', { in: 'PostgreSQL', from: 'a line' })`, `.add('relay', { icon, between: ['outbox', 'queue'] })`: its room is there from the start. `.set({ sub, as })`: how it ends, right of the title. Five side by side fit; for names and lines alone take `graph()`

```js
const shop = system(
  'the shop saves the order',
  {
    shop: { icon: 'server', runs: ['BEGIN', 'INSERT INTO orders…', 'COMMIT'] },
    database: { icon: 'database', holds: { orders: null } },
    mail: { icon: 'mail', holds: 1 },
  },
  { ways: { 'INSERT INTO orders…': 'orders', orders: 'mail' } },
);
show(shop);
say`An order ${() => shop.send('order', ['shop'])}comes in.`;
say`The shop writes it ${() => shop.run('INSERT INTO orders…', 'order', { state: 'ghost' })}into the database.`;
say`With COMMIT ${() => {
  shop.run('COMMIT');
  shop.at('orders').set({ state: null });
}}it is safe.`;
say`Now the shop may die, ${() => shop.at('shop').set({ state: 'no' })}and the order is still there.`;
say`So the mail ${() => shop.send('order', ['orders', 'mail'], { copy: true })}goes out all the same.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/system-dark.webp">
  <img src="media/parts/system-light.webp" alt="What the example of system draws" width="640">
</picture>

### board

`board({ gut: { at: [1, 1] }, 'gut -> blood': {} })`: named things in one picture.

`.to({ name: { ... } })` is the next scene: all else stands still, numbers glide, a new name comes, null goes.

`.to(a, b)`: one after the other, b when all of a is over; `{ d: 4 }` behind them: the seconds of all, `{ d: [0.4, 2] }` of each.

`.to(a).to(b)`: both at once. Where a sends a card, b begins on its arrival, together with what a changes then.

A card with another in goes there along the arrows, and the rest of its patch changes on arrival. `.to(patch, { move: { job: 'queue' } })`: a new one starts there; more ways of it below.

`.jump({ ... })`: the first scene again, with this patch; `{ from: 'here' }`: the last one.

A thing is a `plate: { at: [column, row], icon, runs: ['a line'], ran: 1, holds: ['a row'], tray: true, sub: 'small words', name }`. Or `{ card: 'words', in: 'a plate or row', sub }`, `{ words, size }`: without at, at the foot, `{ bar: 0.4, name, sub }`, `{ cells: 3, of: 8 }`, `{ code: 'text' }`, `{ draw(pen, v) { }, w, h, angle: 0 }`: `v.angle` glides. Each may stand in a plate, with in. `'a -> b'`: `{}` is an arrow between things, lines or rows.

`at: [1, [2, 3]]` is column 1, rows 2 to 3; or px, its middle. Each takes as, a colour, and `state: 'no'` (dead), `'off'`, `'ghost'` (unsure), `'ok'`; null takes a value back.

`.only(['queue', 'worker'])`: a board of these alone, large. `board(things, { like: map })`: its columns and letters. `.mark(['a', 'a line'])`, `zoom([map.at('a')])` take any names.

```text
the ways of a card, in { move: { ... } } behind the patch:
  { job: 'queue' }: from there, for one that is new   { job: ['a', [900, 200]] }: past these to its new place   { 'GET /': ['a', 'b'] }: words that only pass
  onto: 'a card', in the patch: it takes the place of that card
  { sound: 'arrive' }, or false, is heard on arrival; { sound: [false, 'no'] }: of two steps the second
  a card arrives, then the row changes: .to({ job: { in: 'w2' } }, { row: { holds: ['taken'] } }, { d: [0.8, 0.4] })
a drawing on it: { draw(pen, v) { }, w, h, tries: 0, is: 'READY' }: numbers glide, words turn over, numbers named in steps: ['tries'] too; in a plate it has v.w by v.h
a plate with tray: true: its cards lie side by side as in a queue, the first at the right end ('left': at the left one); one that comes stands at the end, and when one leaves the others move up
a card: { card: '47', w: 190 }: so wide at the least; { card: '', w: 66 }: one of many, without words; crossed: true: a line across it
{ words, size: 'xl' }: s, m, l, xl or a number, size: 112, where m is 52; they grow with the other letters
'a -> b': { state: 'ghost', short: 60 }: an arrow that ends 60 px before b
.mark(['update', 2]), .at(['update', 'tries + 1']): a line or words of { code } called update; so for cells and the places of a drawing
{ empty: true, w, h }: a place that is kept free
.only([ ... ]) shows them as they are now; a change there is one of the whole board too
{ letters: 1.2 } behind the things of a board: larger letters
```

```js
const body = board({
  gut: { at: [1, 1] },
  blood: { at: [2, [1, 2]] },
  muscle: { at: [3, [1, 2]], sub: 'doors shut' },
  pancreas: { at: [1, 2] },
  'gut -> blood': {},
  'pancreas -> blood': {},
  'blood -> muscle': { state: 'no' },
  level: { bar: 0.3, name: 'sugar in the blood', as: 'sugar', at: [[1, 3], 3] },
  meal: { card: 'sugar', in: 'gut' },
});
show(body);
say`Sugar goes ${() => body.to({ meal: { in: 'blood' }, level: { bar: 0.9 } })}into the blood.`;
say`The pancreas sends ${() => body.to({ key: { card: 'insulin', in: 'blood' } }, { move: { key: 'pancreas' } })}insulin,`;
say`which opens ${() => body.to({ key: { in: 'muscle' }, muscle: { sub: 'doors open' }, 'blood -> muscle': { state: null } })}the muscle.`;
say`Then the sugar ${() => body.to({ meal: { in: 'muscle' }, level: { bar: 0.35 } })}goes in, and the level falls.`;
say`Without a pancreas ${() => body.jump({ pancreas: { state: 'no' }, meal: { in: 'blood' }, level: { bar: 0.9 } })}it stays in the blood.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/board-dark.webp">
  <img src="media/parts/board-light.webp" alt="What the example of board draws" width="640">
</picture>

## Time and amounts

### value

`value(first)`: one quantity that several things show, so that they are never out of step

Give it for any number, place or fill: `number(k)`, `cells(9).fill(k)`, `ax.dot(k)`, `ruler.put(car, k)`, custom state; or a function of it: `number(() => 3 * k.now)`.

`.to(v)`   goes there softly, as long as the words up to the next change last, 0.6 to 2.4 s; `.to(v, { d: 4 })` takes 4 s.

`.run(v)`  goes there at an even pace and is there when the sentence ends: for time that passes, a dot along a line; `.run(v, { d: 6 })` takes 6 s.

`.flow(rate)`  goes on by itself, so much a second, through all rests: cars, a wave, a wheel. `.flow(rate / 2)` makes it slower from there on, in 0.8 s or `{ d: 2 }`; `.flow(0)` holds it, `.to()` and `.run()` end it; `.set(0)` before it, in one function, begins at 0. No word waits for it.

`.run(10, { lands: true })`  what flows is at 10 at this word: it gets the rate that fits. There it ends; `.flow(2)` in the same function goes on.

`.to(v, { sound: 'arrive' })`  is heard; `.run()` too. The names: onword parts custom.

`.run(60, { sound: { no: [10, 30], ok: 60 } })`  is heard at 10, 30 and 60; `.to()` too.

`.flow(5, { sound: { no: [10, 30] } })`  is heard at 10 and 30, also at a new rate.

`.now`     what it is at this moment: inside a function that is given to a part; outside one the value that was written last.

Two changes in one function begin together, the second `.to` of one value needs its own word. Before the first line it is simply set, silently.

`number(k, { digits: 0 })` rounds it for the viewer.

```js
const k = value(2),
  n = number(() => 3 * k.now, { unit: 'request|requests', digits: 0 }),
  some = cells(30, { columns: 10, label: 'sent' });
show(row(some, n));
some.fill(() => 3 * k.now, { as: 'load' });
say`Two phones send six requests. ${() => k.to(5)}Five phones send fifteen, ${() => k.run(10)}and with every new phone there are three more.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/value-dark.webp">
  <img src="media/parts/value-light.webp" alt="What the example of value draws" width="640">
</picture>

### ruler

`ruler({ from: 0, to: 36, unit: 'm' })`: a number line or a timeline; `from: '09:00'`, `to: '17:00'` is one too. `ticks: [0, 10, 36]` or `{ 0: 'start', 36: 'end' }` or false.

`.put(part, place)` stands a part on the line; the place may be a function, and the part then rides it: `road.put(icon('car'), () => t.now ** 2)`. A second `.put(car, 30)` drives it there while the words are said.

`.event(place, 'words', { as })` `.span(a, b, 'words', { as })`, whose words may be a function of its length, which then counts: `` .span(t, 30, (n) => `${n} s left`) ``, also in `.to()`: their words never lie on each other; a place may be a function here too, and spans that never meet share a row. `now: 0` gives it a present, `.to(12)` moves it, and events are hollow until it has passed them.

`.at('words')` is an event, a span or a part on it. `.set({ from, to })` zooms.

```js
const day = ruler({ from: '09:00', to: '12:00', now: '09:00' });
show(day);
say`At ten ${() => day.event('10:00', 'deploy')}the new version goes out.`;
say`Half an hour later ${() => day.event('10:30', 'first alarm', { as: 'bad' })}the first alarm rings.`;
say`For an hour ${() => day.span('10:30', '11:30', 'errors', { as: 'bad' })}one page in ten fails, ${() => day.to('11:30')}until somebody goes back to the old version.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/ruler-dark.webp">
  <img src="media/parts/ruler-light.webp" alt="What the example of ruler draws" width="640">
</picture>

### lanes

`lanes([['web', [0, 10, 'runs', { as: 'running' }], [10, 20, 'waits']], [box('logs'), [4, 30, 'runs']]], { to: 60, unit: 's' })`: what several things do over one time, a row for each: its name or a part, then its bars `[from, to, 'word', { as, ends, ahead }]`.

`now: 0` (or a value) gives it a present: one line through all rows, the bars grow up to it, `.to(12)` moves it. Without it they are whole.

`ends: 'exit 0'` is the word when the bar is over, `ends: ['exit 1', 'failed']` also colours its last moment. `ahead: true` shows its whole length, pale, as soon as it begins: a wait that is known. A word without room in its bar stays away.

`.set({ to: 300 })` zooms; `.bar('web', 20, 30, 'runs', { as })` adds one; `.at('web')` is a row (`.out()`, `.mark()`, focus), `.at('web').at(2)` or `.at('runs')` a bar, `.at('web').put(box('new'))` gives it another thing.

```js
const course = lanes(
  [
    ['init', [0, 14, 'runs', { as: 'good', ends: 'exit 0' }]],
    [
      'web',
      [14, 32, 'runs', { as: 'good', ends: ['exit 1', 'bad'] }],
      [32, 52, '20 s', { as: 'wanted', ahead: true }],
      [52, 90, 'runs', { as: 'good' }],
    ],
  ],
  { to: 40, unit: 's', now: 0 },
);
show(course);
say`First ${() => course.to(14)}the init container does its work and ends.`;
say`Then web ${() => course.to(32)}runs, and fails.`;
say`It waits ${() => course.set({ to: 90 })}for ${() => course.to(52)}twenty seconds, ${() => course.to(80)}and runs again.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/lanes-dark.webp">
  <img src="media/parts/lanes-light.webp" alt="What the example of lanes draws" width="640">
</picture>

### timeline

`timeline({ eggs: [0, 8, 'boil'], late: { line: 6 } }, { from, to, unit, ticks, now })`: rows on one axis, and a line that crosses them at one moment. The whole picture. `from: '19:00'` is a time of day; `ticks: [0, 40]` or `{ 14: '14 days' }` or false.

A `row: [2, 6, 'words', { as, ahead, pieces }]`, a list of such bars, `['copy', 'delete']` for steps of equal width, or `{ bars, name: 'two\nlines', now, end }`. `ahead: true` shows a bar pale before its time, `pieces: 8` cuts it; one that goes on after the axis fades there. `brace: [0, 3, 'lent for 3 min']` stands over a stretch of the row, `signs: [0, 1, 2]` under its bars, each when its moment has come. `end: { lost: ['one tray', 'gone'] }` stands behind the row with its title over it; '' is an empty place.

A `line: { line: 6, name, as, state: 'no', rows: ['eggs'] }`. `again: true` (or a word): what is under way there is lost, turns red and begins again, and what follows is later. `over: true`: the row ends there. `until: [9, '3 min']`: what is done by then loses nothing.

`{ words: 'Which one?' }`: at the foot.

`.to({ ... })` is a patch of the last scene: what is new comes, null goes. With `now: 0` the time runs: `.to({ now: 6 })` for all rows, `{ eggs: { now: 8 } }` for one; new lines and ends of the patch come when it is there. `.jump({ ... })`: the first scene again with this patch; `{ from: 'here' }`: the last one; `.reset()`.

`.at('eggs')`, `.at(['eggs', 2])`, `.at(['eggs', 'late'])` for mark, zoom and focus, which leaves the other rows pale.

```js
const kitchen = timeline(
  {
    roast: [0, 60, { ahead: true }],
    buns: [0, 60, { pieces: 6 }],
  },
  { to: 80, unit: 'min', ticks: [0, 30, 60], now: 0 },
);
show(kitchen);
say`A roast needs an hour, and a tray of buns ten minutes.`;
say`At minute ${() => kitchen.to({ now: 45, cut: { line: 45, name: 'no power', state: 'no' } })}forty-five the power fails.`;
say`What is ${() => kitchen.to({ cut: { again: 'again' } })}in the oven is spoilt, ${() => kitchen.to({ now: 80 })}and begins again.`;
say`The roast ${() => kitchen.to({ roast: { end: { lost: ['45 min', 'gone'] } } })}lost all its time,`;
say`and the buns ${() => kitchen.to({ buns: { end: { lost: '5 min' } } })}one tray.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/timeline-dark.webp">
  <img src="media/parts/timeline-light.webp" alt="What the example of timeline draws" width="640">
</picture>

### bars

`bars({ name: 3, other: 5 }, { unit, max, digits, label, as })` or `bars([5, 2, 8])`: amounts beside each other on one scale, which is the largest amount of the film, or max. The label stands under them.

An amount may be made of several: `bars({ rate: { interest: 3, repaid: 5 } })`, and `.at('rate', 'interest')` is one of them.

0 is an amount and has its number; null is none yet: the name stands alone until `.to(9)`.

`.at('name').to(9)` grows while the words about it are said; an amount may be a function. `.at(2)` is the second bar: `.as()` `.mark()`.

`.to({ name: 4, other: 1 })` gives all of them, in this order. `.push({ third: 2 })` `.insert(1, {...})` `.pop()` `.shift()`.

`.swap(i, j)`: both are picked up and change places. `.keep([2, 3])` or `.keep('network')`: only these stay. `.sort()` by size. `.walk(i, j, (n) => ...)`.

```js
const wait = bars(
  { disk: 12, network: 30, waiting: null },
  { unit: 'ms', label: 'where the time goes' },
);
show(wait);
say`The disk is quick, and ${() => wait.at('network').mark()}so is the network.`;
say`But ${() => {
  wait.at('waiting').as('slow');
  wait.at('waiting').to(190);
}}most of the time is spent waiting in line.`;
say`Largest first, ${() => wait.sort((a, b) => b - a)}it is plain where to begin.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/bars-dark.webp">
  <img src="media/parts/bars-light.webp" alt="What the example of bars draws" width="640">
</picture>

### histogram

`histogram({ from, to, unit, step, counts, data: [numbers], label, as })`: how many fell into each step of a line of numbers; `counts: true` writes how many over every step that has any. The label stands under the line.

`.to([counts])` sets all steps.

`.drop(value, count)` or `.drop([numbers])`: they fall into place while the words are said; returns the step they fell into.

`.at(1000)` the step that holds 1000, `.at([200, 1000])` all from 200 to 1000: `.as()` `.mark()`.

`.span(200, 1000, 'the tail', { as })`: a name over a stretch, which takes its colour.

```js
const times = histogram({
  from: 0,
  to: 1000,
  unit: 'ms',
  label: 'answers from one server',
  as: 'quick',
});
show(times);
say`Out of a hundred answers, ${() => times.drop(10, 99)}ninety-nine come back at once.`;
say`One ${() => times.drop(1000, 1)}takes a whole second.`;
say`That rare slow end is called ${() => times.span(700, 1000, 'the tail', { as: 'slow' })}the tail.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/histogram-dark.webp">
  <img src="media/parts/histogram-light.webp" alt="What the example of histogram draws" width="640">
</picture>

## Mathematics

### axes

`axes({ x: [0, 6], y: [0, 36], xLabel, yLabel, xUnit, yUnit })`. Its pieces are made, then shown with `add(piece)`; each reads the others at every frame.

`.curve(fn, { upTo, from, to, as, label })` or `.curve([[0, 35], [3, 110], ...], { smooth })` through points: traced while the words are said, or upTo a `value()` (what was drawn stays when it goes back; `keep: false` takes it along); `.to(fn2)` bends it and leaves the old one faint.

`.level(1000, '1 core', { as })`: one height with a name.

`.dot(x, { on, y, show: 'x'|'y'|'both', label, drop })` rides the last curve; `.to(x)`. `.line(p, q, { show: 'slope' })` through two dots, places or `[x, y]`; `.slope`; the tangent when they meet.

`.step(p, q, { across, up })` one along, one up, with their numbers; across and up are words in place of a number, or false for none; `add(low.dot(t), { from: step.at('up'), copy: true })` writes the height into another chart. `.steps([50, 75, 87.5], { as })` several along the last curve, one after the other. `.span(80, 100, { label, as, on: 'y' })`: a stretch of an axis, its ends may be a `value()`. `.area(a, b, { under, over, show: 'total' })` down to the axis or to a second curve, `.total`. `.points([[x, y], ...])`.

`ticks: false`, or xTicks, `yTicks: false`, `[0, 5, 10]` or `{ 5: 'crash' }`; `frame: 'ground'` leaves only the line below. `.at(x, y)` is a place for `.put(part)`, `.hold(part)` or a link. `zoom(dot, 20)` narrows the window, `zoom()` returns, `.to({ x, y })` sets it; `.to({ yTimes: 60, yUnit: 's' })` tells the same picture in another unit

```js
const ax = axes({
    x: [0, 6],
    y: [0, 36],
    xLabel: 'seconds',
    yLabel: 'metres',
    xUnit: 's',
    yUnit: 'm',
  }),
  gap = value(2);
const trip = ax.curve((t) => t * t, { as: 'distance' }),
  a = ax.dot(3, { show: 'both' }),
  b = ax.dot(() => 3 + gap.now),
  chord = ax.line(a, b, { as: 'speed', show: 'slope' });
show(ax);
say`${() => add(trip)}A car pulls away, and this is how far it has gone. ${() => add(a, b)}Take two moments.`;
say`The line through them ${() => add(chord)}climbs eight metres per second.`;
say`${() => gap.run(0)}Let one dot slide into the other, and the line becomes the tangent.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/axes-dark.webp">
  <img src="media/parts/axes-light.webp" alt="What the example of axes draws" width="640">
</picture>

### shapes

`shapes()`: figures in one scale, sizes and places in units, y upwards; the picture finds the scale and the middle by itself.

`.circle(r)` `.square(a)` `.rect(w, h)` `.polygon([[0, 0], [4, 0], [0, 3]])` `.segment([0, 0], [1, 0])` `.sector(r, 0, 90)` `.tiles([1, 2, 3])` (columns of unit squares) `.write('= pi *', [x, y])`; options `{ at: [x, y] the middle, corner: [x, y] lower left, as, label, state: 'ghost', fill: 0 to 1 }`. Shown with `show(g, c)` or `add(c)`.

Every shape: `.move(dx, dy)` `.moveTo(x, y)` `.turn(90, { round: c })` `.copy(3, { turn: 90, round: c })`, or `{ at, by, corner, as, w, h, label }`: it comes out of the first one, and a label goes to the first copy; `.fill()` `.clear()` `.minus(other)` `.and(other)` (new shapes: add them), `.label('r^2')` in the middle, `.label('left', 'r', { as })` at a side, which takes the colour; `.at('left')` is that side. Sides: top bottom left right `'top left'`, of a polygon 1, 2, 3 in the order of its points.

What is larger lies under what is smaller; of two equal ones the one that came or moved last lies on top; words lie over all of them. `g.at(x, y).put(part)` stands any other part there. `rect.cut(4, { down })` gives the parts, `.to(w, h)`. circle: `.cut(8)`, later `.cut(16)` thinner; `.open('top')` lays that half of the rim flat, `.open()` both; `.lay()` pushes the halves into each other; `.fold()` makes it round again; `.take(a, b)`: what lies on it sinks into its slices; `.slices` is how many are seen; its sides are also `'rim'` and `'radius'`.

```js
const g = shapes(),
  c = g.circle(1, { as: 'area' }),
  sq = g.square(1, { corner: [0, 0], as: 'radius', label: 'r^2' });
show(g, c);
say`A circle ${() => c.label('radius', 'r', { as: 'radius' })}with its radius, ${() => add(sq)}and a square on it.`;
say`Put it aside, ${() => {
  sq.move(1.8, -0.5);
  c.cut(8);
}}and cut the circle into slices.`;
say`Open it, ${() => c.lay()}and push the halves into each other.`;
say`Cut thinner, ${() => c.cut(32)}and it is nearly a rectangle.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/shapes-dark.webp">
  <img src="media/parts/shapes-light.webp" alt="What the example of shapes draws" width="640">
</picture>

### plane

`plane(range)`: a grid from -range to range, or as far as there is room.

`.vector(x, y, { as, label, show: true, from })` is an arrow; show writes its two numbers, from: another vector puts it at that one's tip. `add(v)` draws it. `v.to(x, y)`, `v.x` and `v.y` where its tip is now.

`.apply([[a, b], [c, d]])` moves the grid and everything on it together while the words are said; the next one goes on from there. `.to(matrix)` goes to one, `.reset()` back. `.matrix` and `.det` may be read at every frame.

`.at(x, y)` is a place that goes along: `.put(part)`, a link.

```js
const p = plane(4),
  i = p.vector(1, 0, { as: 'first', show: true }),
  j = p.vector(0, 1, { as: 'second', show: true });
show(p);
say`Two arrows, ${() => add(i)}one to the right ${() => add(j)}and one up.`;
say`${() =>
  p.apply([
    [1, 1],
    [0, 1],
  ])}A shear leaves the first alone and pushes the second over.`;
say`${() =>
  p.to([
    [0, -1],
    [1, 0],
  ])}A quarter turn moves them both.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/plane-dark.webp">
  <img src="media/parts/plane-light.webp" alt="What the example of plane draws" width="640">
</picture>

### formula

`formula('(25 - 9) / (5 - 3) = 8', { size, as })`: written plainly, or as TeX in String.raw. \\speed{8} takes a colour of the film.

A name in the options stands for a value: `formula('0.99^k', { k })`, k a `value()` or a function; its digits stay as many as it needs where it rests.

`.to('new form', { k, from: [parts] })`: equal terms glide to their new places, new ones fly in from the same numbers in those parts, which stay. `add(f, { from: [parts], copy: true })` does it for the first form.

`.at('h', 2)` is the second h, `.at('6h')` a stretch: mark it, colour it, link it, focus on it, or say what it is: `brace(work.at('8'), 'metres per second')`. `.cancel('9')` strikes out every 9; the next form leaves them out.

```js
const two = box('5 s, 25 m'),
  one = box('3 s, 9 m'),
  k = value(2);
const work = formula('(25 - 9) / (5 - 3)'),
  left = formula('0.99^k', { k });
show(col(one, two));
say`Distance divided by time: ${() => add(work, { from: [one, two], copy: true })}sixteen metres in two seconds.`;
say`That ${() => work.to('(25 - 9) / (5 - 3) = \\speed{8}')}is eight. ${() => work.at('8').mark()}Eight metres per second.`;
show(left);
say`Every extra server ${() => k.to(100)}multiplies by the same number.`;
say`And one ${() => left.to('1 - 0.99^k ~= 0.63')}minus that is what remains.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/formula-dark.webp">
  <img src="media/parts/formula-light.webp" alt="What the example of formula draws" width="640">
</picture>

## A drawing of your own

### custom

`custom({ w, h, name, state, steps, places, ends, draw(pen, s, { ease, mix }) })`: a drawing of the film's own. name: for messages.

w, h: up to 1728 x 888 px at full size. 1920 x 1080 is the whole picture: `show(road, web)` puts web on the road. Shapes may run off the screen, words may not.

state: numbers, or lists of them, glide: `.to({ angle: 2, high: 1 })` together, softly; `.to({ apart: 1 }, { turn: 1 })` in turn, in the time there is, `{ d: 3 }` for all or `{ d: [0.4, 2] }` for each. `.to(a).to(b)` begins both at once. A `value()` or a function is followed. Taken names: see below.

Words, `{ is: 'READY' }`, and numbers named in `steps: ['tries']` turn over: the old fades, the new comes.

`.jump({ sent: 0 })`: the same case again: what differs fades over in 0.9 s, or in `{ d }`; a `.to()` behind it waits. The rest stays; `{ from: 'start' }`: as it was at first.

`ends: { on: 0 }`: there it is over, as with `.out()`: what was just sent strikes it, traffic to it stops.

s: the state now; `s.t`: the second of the film; `s.of(web)`: `{ x, y, w, h }` of a real part in px of the drawing, also while it moves. `pen.part(web)` draws it here.

`places: { radius: (s) => [x, y, w, h], tip: [x, y], wheel: { x, y, r } }`: `pic.at('radius')` can be marked, braced, linked; the mark of a circle is a ring. `pic.at('tip').put(web)` stands a real part there; it goes where the place goes, in its usual size, or as small as `[x, y, w, h]`.

`ease(x, a, b)`: 0 before a, 1 after b, softly between. `mix(a, b, u)`: u = 0 is a, 1 is b. pen: see below.

```text
pen, in px of the drawing; each takes the style that stands there, all of it may be left out:
  rect(x, y, w, h, { fill, stroke, width, dash, upTo, cap, alpha, radius })
  circle(x, y, r, { fill, stroke, width, dash, upTo, cap, alpha, fade })
  line(x1, y1, x2, y2, { stroke, width, dash, upTo, cap, alpha })
  poly([[x, y], ...], { fill, stroke, width, dash, upTo, cap, alpha, closed, smooth, radius })
  path('M0 0 L9 9', { fill, stroke, width, dash, upTo, cap, alpha })
  arrow([[x, y], ...], { stroke, width, dash, upTo, cap, alpha, closed, smooth, radius, head })
  icon(name, x, y, size, { stroke, fill, upTo, alpha })  names: onword parts icon
  text('words', x, y, { size, weight, font, fill, align, base, digits, halo, upTo, alpha, fit })
  write('pi r^2', x, y, { size, fill, align, halo, alpha })  in the face of formula
  part(web, x, y, { scale, rotate, alpha, copy })  a real part, or without x, y where it stands; it is not seen in its own place meanwhile, unless copy: true
  group({ x, y, cx, cy, scale, rotate, alpha, quiet, scope }, fn)  moves, turns, sizes and fades what fn draws, about its 0, 0 or cx, cy
  clip(x, y, w, h, fn, { radius })  measure('words', { size, weight, font }): how wide they are
x, y is the middle of a circle, an icon, a part and words; align: 'left' begins words there, 'right' ends them there.
colours: ground surface sunk line rim edge faint muted ink, and blue green yellow red purple teal, each also as .on words on it, .edge its darker edge, .soft a pale ground, .line curves and outlines, .ink words in that colour.
  A mix of two is a colour too: ['red', 'yellow', 0.5] is orange. A name from the colours of the film is none: write the colour it has.
  Another ground: the first thing drawn is rect(0, 0, 1920, 1080, { fill: ['blue.soft', 'ground', 0.5] }).
width: 'hair' 2, 'thin' 3, 'normal' 5, 'bold' 8 px, or a number, 0 for no line. Near the camera a width with a name stays as thin, a number grows with the drawing: 4 / s.zoom does not.
size: 's' 40, 'm' 52, 'l' 72, 'xl' 104 px, or a number; words that are read need 36 at least. font: 'ui', 'mono', 'math'. weight: 400 to 800, of 'ui'
upTo: 0..1 draws the first part of a line or of words. cap: 'flat' ends a line where it ends, without a round end. dash: true, or [on, off] in widths of the line. radius: 's' 10, 'm' 18, 'l' 26, 'xl' 36 px, or a number
fit: 300 shows words only where they have room in 300 px, and lets them come while the room grows: the words in a bar take its width
text(['there', 'left', s.gone], x, y): two texts in one place, the first gone at the half, then the second, never one on the other
halo: 'ground' keeps a line behind words off them. digits: 'even' gives all the same room. base: 'line' puts their foot at y. head: 'both', 'none'. smooth: a curve through all points
rotate: degrees, clockwise. alpha: 0..1. quiet: 0..1 lets a group sink into the ground, as focus() does. scope: 'terminal' gives it the colours of a terminal
light: circle(x, y, r, { fill: 'yellow', fade: true, alpha: 0.5 }), strongest in the middle, nothing at the rim
state: names that are taken: t w h k px as hue tone ink out wentOut off quiet state label size called kids enter outline of d even sound
  check names a state that was given a value and that draw() never reads: an option that is gone, or another name
.to(state, { d, even, sound }): d is the time of all that stands in this call, so a word that only appears gets a call of its own.
  Put no ease() on a state again: it is soft already. even: true is for a fall, a clock, equal steps
  A state that is a word turns over at once, in 0.6 s; in one step with numbers that glide, at the half of their time. So does a number named in steps: ['tries'].
  Any other number passes all that lies between: from 0 to 5 a counter shows 1, 2, 3 and 4, and a list of words the words between
  A value() that a state follows goes over with .jump() too: name it, .jump({ now: 0 }), or .set() it in the same function. A .to() or .run() of it behind that begins when the jump is over
  sound: arrive leave send ok no write count tick; leave and send are heard when the movement begins, write all along, the others when it ends. Without it a drawing is silent
  .to(a, b, { d: 4, sound: 'arrive' }) is heard at each step, a and b; { sound: [false, 'arrive'] } only at b. Once, when all is over: .to(a, b, { d: 4 }).to({}, { d: 4, sound: 'arrive' })
A drawing that draws nothing keeps a place free: lines go through it.
add(f, { from: [pic.at('r')], copy: true }) lets the term r of a formula set out from the place named r
```

```js
const pic = custom({
  w: 640,
  h: 420,
  name: 'the circle',
  state: { cut: 0, turn: 0 },
  places: { radius: [300, 190, 200, 20] },
  draw(pen, s, { ease }) {
    pen.circle(300, 200, 190, { fill: 'surface', stroke: 'ink' });
    pen.line(300, 200, 490, 200, { stroke: 'red', width: 'bold', upTo: s.cut });
    pen.write('r', 395, 240, { fill: 'red.ink', alpha: ease(s.cut, 0.5, 1) });
  },
});
show(pic);
say`Out from the middle ${() => pic.to({ cut: 1 })}goes the radius. ${() => pic.mark('radius')}Remember this line.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/custom-dark.webp">
  <img src="media/parts/custom-light.webp" alt="What the example of custom draws" width="640">
</picture>

### zoom

`zoom(x)`: the camera goes straight to x and follows it when it moves; `zoom()` goes straight back

A new picture begins whole, or near with `zoom(land.at('town'))` right after `show(land)`, in the same function or between the same two lines: the last one goes as it was seen, and no flight is seen, unless something of it stays or zoom has `{ d }`.

x         a part, a piece of one, or a place that a drawing names: `pic.at('town')`. A part comes at most 2.2 times nearer. A place `[x, y, w, h]` is shown whole, with air round it, however small it is; one in the shape of the screen (16:9), in a drawing of the whole picture, is shown exactly, edge to edge. check notes what the edge of the screen cuts while the camera rests.

`zoom([a, b])`  so near that all of them are seen whole, with air round them.

`zoom(x, 8)`  so many times nearer.

`{ d: 3 }`  the seconds of the flight, `zoom({ d: 3 })` those of the way back. Without it 1.2 s, and a hundredfold 2.4 s: everything grows by equal ratios in equal times.

`{ keep: [map, title] }`  on the way in: these stay where they are on the screen, as large as they are, until the camera is back.

In a drawing words and shapes grow, and lines whose width is a number; a line whose width has a name, or none, stays as thin. `s.zoom` is how many times nearer the camera `is: { size: 40 / s.zoom }` keeps a word as large as it was, `{ alpha: ease(s.zoom, 20, 60) }` shows it only close by.

Inside axes it narrows the window and moves no camera.

```js
const land = custom({
  w: 1920,
  h: 1080,
  name: 'the island',
  places: { town: [1200, 600, 17, 9] },
  draw(pen, s) {
    pen.circle(1100, 560, 400, { fill: 'green.soft', stroke: 'green' });
    for (let i = 0; i < 12; i++)
      pen.rect(1201 + (i % 6) * 2.6, 601.4 + (i > 5 ? 3.8 : 0), 2, 2.4, {
        fill: 'surface',
        stroke: 'ink',
      });
    pen.text('an island', 960, 400, { size: 52 / s.zoom });
  },
});
show(land);
say`This is an island. We ${() => zoom(land.at('town'))}go down to its only town, and count twelve houses.`;
say`From there we ${() => zoom()}come back to where we were.`;
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="media/parts/zoom-dark.webp">
  <img src="media/parts/zoom-light.webp" alt="What the example of zoom draws" width="640">
</picture>

<!-- end -->
