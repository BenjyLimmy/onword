---
name: onword
description: "Turns one JavaScript file, a narration with each picture change written at its word, into a narrated animated mp4. Use for any narrated animated film: 'make a video about X', a lesson film, a diagram or a drawn scene that moves with a voice, or to change such a film."
---

# onword

You write one JavaScript file: what is said, and at the word where something changes, the change. onword speaks it, times it, adds effects and subtitles, and makes one mp4.

It needs the command `onword`. If that is missing, ask the user, then: `git clone https://github.com/BenjyLimmy/onword && cd onword && npm install && npm link && onword setup`. `setup` fetches a browser (about 200 MB) and names what is missing. The `docs/` named below are there.

## First the movement

**What is it for?** To show that onword can do something, make one picture or 20 seconds and call it a trial. For a film that somebody learns from, settle first what they can answer afterwards; if a skill for teaching or explaining is installed, load it first.

A film is good when one movement in it shows the answer. Settle this before any code:

1. **The question**, in the viewer's words. It is the title.
2. **The answer**, in one sentence.
3. **The movement that shows the answer**: what moves, by which rule, how it ends, and in which sentence. It answers without sound. If a still picture with an arrow says as much, look for another.
4. **The wrong idea** that the viewer has. Let the picture try it, and let it fail.
5. **A row for each sentence**: what is said | what causes the change | how the old becomes the new. A row without a change stays if it says why, what fails without it, or what it costs: ring what it is about. A row with two becomes two sentences.

Write 2 to 4 as comments above the film.

| The answer is about | What moves | `onword patterns` |
|---|---|---|
| more coming in than going out | marks keep coming, a line grows by itself | `queue` |
| something that feeds itself, or never stops | it goes round and round | `loop` |
| how much, how many | one quantity runs; a curve, a number and a crowd follow it | `few-to-many`, `any-n` |
| how fast something changes | a height on a curve writes a second curve below | `trace` |
| one in very many | the camera goes in, and out again | `scene` |
| what a change is good for | the same scene again, or beside it, ends differently | `again`, `side-by-side`, `two-designs` |
| what happens on the way | the thing goes through all stations, or into a box that opens. Alone it is a tour: let it fail at one station and go again | `one-trip`, `inside` |
| what is sent and then stays | the message becomes the content of its place | `arrives` |
| which of several ways, and when | one failure goes through each, then a table: what each costs, and its case | `trade-off` |
| which way survives one moment, or which step comes first | a line falls through several rows, and at its end each says what it lost | `onword parts timeline` |
| what is stopped and begins anew | a blow ends it; a fresh one comes into its outline | `restart` |
| who gets what, and who does not | what is asked for comes back, or is refused | `refused`, `wanted` |
| what is the same, and what is not | one is laid on the other, or copied from it | `laid-on`, `copy` |
| what waits, and who decides the end | a clock runs over several bars | `over-time` |
| how fast little is left | half of it leaves, again and again | `halving` |
| the last ten seconds | the first picture comes back, changed to the answer | `ending` |

`onword patterns <name>` prints a short film and its picture. Take the nearest.

**Parts or a drawing?** Draw it yourself with `custom()` when the viewer knows the thing by its look, when lengths must be compared by eye, or when things change places far apart. One drawing may carry a whole film; then this page is enough. Take parts (boxes, links, lists, charts) for things that talk to each other, hold something or are counted. **For a film with parts, read [parts.md](parts.md) now.**

## A film to start from

```js
import { ask, box, custom, film, pause, say, show, think, value } from 'onword';

// Answer: the Moon turns once in the time in which it goes round us once.
// Wrong idea: the Moon does not turn.
// Movement: the Moon goes round us with a red spot on it, on and on. Without a turn of its own the spot leaves us; with one it stays.
export default film('Why do we always see the same side of the Moon?', { theme: 'night', rest: 1.4 }, () => {
  const round = value(180), turn = value(0); // degrees round us, and about itself
  const at = (s) => (s.round * Math.PI) / 180;
  const moon = (s) => ({ x: 960 + 390 * Math.cos(at(s)), y: 540 - 390 * Math.sin(at(s)), r: 100 });
  const sky = custom({
    w: 1920, h: 1080, name: 'the sky', state: { round, turn }, // the drawing follows both
    places: { earth: [960, 540], moon },
    draw(pen, s) {
      const { x, y, r } = moon(s);
      pen.rect(0, 0, 1920, 1080, { fill: ['blue.soft', 'sunk', 0.6] }); // the ground of this film; yours has another
      pen.circle(960, 540, 390, { stroke: 'line' });
      pen.line(960, 540, x, y, { stroke: 'muted', dash: true });
      pen.circle(960, 540, 200, { fill: 'blue' });
      pen.group({ x, y, rotate: -s.turn }, () => {
        pen.circle(0, 0, r, { fill: 'muted' });
        pen.circle(60, 0, 24, { fill: 'red' });
      });
    },
  });
  sky.at('earth').put(box('you', { icon: 'person' })); // a real part stands at a named place of the drawing
  show(sky);

  say`From the Earth you always see the same side of the Moon. A red spot marks it.`;
  ask`So ${() => sky.mark('moon')}the Moon never turns?`;
  think(3);
  say`Let us try that. ${() => round.flow(45)}The Moon goes round you, and it does not turn. The spot leaves you, and you see the back.`; // goes on through the rests too
  say`Once more, ${() => round.to(540)}from the start.`;
  say`Now ${() => { round.flow(45); turn.flow(45); }}it also turns, once in every round. The spot stays with you.`;
  pause(3); // the movement alone
  say`So the Moon does turn: once, in the time in which it goes round you once.`;
});
```

## Calm pictures

**Only what explains moves, one thing at a time, on a way that is seen. All else stands still, in even rows, equally large.** No badge, counter or small dot that the voice does not name. The rest of a code or table may stand there, pale. What finds no room gets another picture: the screen never decides what is left out. A program or a store shows what it holds now: `system`; a map that every sentence changes: `board`. Stop the film anywhere: a clean drawing, nothing half covered, no lines that cross.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../docs/media/busy-and-simple-dark.webp">
  <img src="../../docs/media/busy-and-simple-light.webp" alt="“Till three is free, so the next one goes there.” Busy: tilted tills with badges, everybody on the way, crossing arrows, a clock. Simple: equal tills and grey people in rows, one blue person on a dotted line to till three." width="640">
</picture>

- **Large.** What is read has 52 px (`'m'`) or more: on a phone everything is a fifth of its size. What is spoken of first is half as high as the screen, or the camera begins near it, with nothing cut by the edge and nothing empty below. Two to four things of a map get a picture of their own: `show(map.only(['queue', 'worker']))`.
- **A shape and a colour mean one thing** in the whole film. Three colours are enough. What turns bad gets its colour with `as` at the word, not by its name.
- **Colours from the subject, not from the examples.** The theme is light, or `{ theme: 'night' }`; another ground is a first `pen.rect` over the whole screen. A mix of two is a colour: `['red', 'yellow', 0.5]` is orange.
- **When one scene replaces another, the old one is gone first**: `pic.to({ street: 0 }, { map: 1 })`. One that returns is changed first, then shown: `pic.to({ map: 0 }); show(pic)`. What is to be seen moving stands after `show(pic)`: before it, it is over when the picture comes.

## Tell one thing at a time

- **One question, one answer** in a film, or in each `part()` of it: `part('What does it cost?', { found: 'a second wage' })` shows a card, and the next card what was `found`; from the fourth part on, `{ list: false }`: both, no list. The case comes before its name and its rule.
- **One step a sentence: cause, effect, rest.** A step is what one function sets going: two steps are two sentences.
- **Each thing comes with the sentence that needs it.** Open with what the first sentence is about.
- **The picture says what is true.** What is gone, full or refused looks so and stays so, until the word that ends it. A label changes at its word, not before. A ring only points: enough for a reason, not for what happens.
- **An answer in several steps is named before it plays.** Write the steps on the stage, a few words each, and colour each at the word where it happens.
- **One new name a sentence**, in the voice's words, on the thing it belongs to.
- **`ask` is the question that the viewer has now**, one to three in a film or `part()`. `think(5)` after it gives time to answer, with a sign that shows the time left. In a question longer than 2.5 s the thing it is about changes or is ringed at its word.
- **Where the answer is seen, nobody speaks for 3 to 5 s**: `pic.to({ water: 1 }, { d: 5 })` at the last word before it, or `pause(3)` where something flows. The word for what was seen comes after it. `rest: 1.4` at the head of a film lets every picture stand so long before it goes.
- **End in the picture of the question**, changed to the answer. The last sentence says what follows from it.
- Spoken language, 20 words a sentence at most.

## Work like this

1. **Read the narration alone, before any drawing.** `onword words film.js` (or a table in `words.md`) names what is too long, hard to hear or absolute; `onword words words.md --against film.js` later says whether the film has every sentence. Ask 'why?' and 'or else?' after each sentence: what the film does not answer is a hole.
2. **Then write the whole film at once.** `onword parts custom`, `value` and `zoom` tell all that a drawing takes. A film may import files beside it.
3. **`onword check film.js`** names in seconds what refuses the film, each with a repair, then remarks: first those on what a picture says, then the pace. Mend all in one edit. Do not wait for the voice.
4. **Look at the story**: the sheet that `check` names. Does each frame show what is said?
5. **Look at the movement**: `onword look film.js --strips`, a row for each sentence; `18-21` shows 12 frames of one, `18-21 83-89` several, `--says 98-101` sentences by number. Is the sender still alive? Does each thing change at its word, and the effect begin where the cause arrives?
6. **Look at frames that you did not choose**: `onword look film.js 5 15 25 35`. Read each without its words: what does every bar, line, frame and colour claim, and is it true?
7. **Once each**: `onword check film.js --story`, for what still contradicts the words, and `onword look film.js --words`, the middle of every sentence and below it the end.
8. **`onword make film.js`** waits for the voice, checks with its real times, draws, proves one mp4 beside the film file, and names what stands too short or was changed meanwhile.
9. **Look at the made film**: `onword look film.mp4 --every 2`, or `--words`, the last picture of each sentence. After a change `onword look new.mp4 --against old.mp4` names the stretches that differ; `--says 13,19` pairs these sentences.

The built-in voice speaks English, on a Mac with Apple silicon, after a download of 8.7 GB: ask before `onword setup --voice`. `--voice none` makes a film without speech. Another voice: `docs/voices.md`.

## Time

- `` say`...` `` is the narrator, `` ask`...` `` the learner. A function inside runs at the word after it, so a step for "and dies" stands before "and"; one at the end runs when the line ends, and code between two lines in the gap. Make all parts inside the function given to `film()`.
- **Leave words after a change**: `.to()` lasts as long as the words up to the next one, 0.6 to 2.4 s. `{ d: 3 }` sets the seconds. `.run(x)` of a value goes at an even pace and is there when the sentence ends, or after `{ d: 6 }`.
- **At once or in turn**: `pic.to({ a: 1 }).to({ b: 1 })` begins both at once. `pic.to({ a: 1 }, { b: 1 }, { d: 4 })` runs one after the other, 4 s for both, `{ d: [1, 3] }` for each. A `board` does the same. `pic.jump({ a: 0 }, { from: 'start' })` starts the case again: what differs fades; without `from` a drawing keeps what you do not name. A state that is a word, `{ is: 'READY' }`, turns over at once; name a number in `steps: ['tries']` and it does too. Any other number passes all that lies between: never choose words by it. What only appears gets a call of its own, or it fades in for 4 s.
- **`.flow(rate)` goes on by itself**, so much a second, through every rest; nothing waits for it, `.flow(0)` holds it.
- `rest(3)`: the picture stands 3 s, from when all in it stands; `pause(3)`: nobody speaks for 3 s. `` say.quick`...` `` leaves out the second after each step of a series.
- `check` refuses 2 s in which nobody speaks, unless `rest()`, `pause()`, `think()` or a movement with `{ d }`, up to 6 s, fills them, and a picture that for 8 s of speech stands still, or only flows, with no ring or focus. Why, and all other times: `docs/timing.md`.

## A drawing of your own

- **1920 x 1080 is the whole screen.** Shapes may run off it, words not.
- **`state` is what moves**: numbers, with `pic.to({ open: 1 })`, or a `value()` that several things follow. Both start and end softly: an `ease()` in `draw` makes them rush. `{ d: 3, even: true }` goes at one pace, for a fall or equal steps. `ease(s.open, 0.5, 1)` is for what comes in a part of the way, and `ease(s.go * 6 - i)` lets six things go one after the other. Give one thing one state, and compute in `draw` what follows from it. `s.t` is the second of the film.
- **Draw one thing in a small function and call it many times**, with `pen.group({ x, y, scale, rotate }, fn)`. `rotate` is in degrees; a text has its middle at x, y. Words in a bar take its width: `{ fit: w }`; of two in one place, `pen.text(['there', 'left', s.gone], x, y)`, one is seen. A number and the things it counts come from one value. Spread a crowd by its number `i`, not by `Math.random()`: the film is built several times.
- **`places` are named** for `mark`, `zoom` and real parts: `[x, y]`, `[x, y, w, h]`, a circle `{ x, y, r }`, or a function of the state that gives one. `pic.at('door').put(box('web'))` stands a part there, and it goes along. `s.of(web)` tells where a part is, `pen.part(web)` draws it turned or large.
- **The camera moves when distance is the sentence**: `zoom(pic.at('window'), { d: 3 })`, and `zoom({ d: 3 })` back. A new picture begins whole, or near with `zoom(place)` right after `show(pic)` in the same cue.
- **Drawings and values are silent until you say so**: `pic.to({ fall: 1 }, { sound: 'arrive' })` is heard when it ends, `{ sound: [false, 'no'] }` only after the second step, `clock.flow(5, { sound: { no: [10, 30] } })` at 10 and at 30. Give a sound to what explains, three to ten in a film or `part()`, and the same thing the same sound. `film(title, { sounds: 'named' }, ...)` leaves only these and `state: 'no'`.

## When it is not what you meant

| You see | Write |
|---|---|
| two charts of one amount, which do not agree by eye | one drawing with one scale |
| the voice refuses a line | four words or more; `onword say 'so' 'or so'` tells how each is heard |
| a word said wrong | `film(title, { terms: { kubectl: 'cube control' } }, ...)` |

What onword lacks: draw it, and propose an issue.

## Done means

`make` proved the mp4, you looked at its sheet and the strip of its movement, and you checked every fact. Say that nobody has listened to it, or that it has no voice. Whoever asked for it decides where it is published.
