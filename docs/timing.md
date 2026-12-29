# How a film gets its times

A film file holds no times. It says at which word something changes. This page says how onword makes seconds of that, so that you can read what `onword check` prints. The numbers stand in `src/time/`, `src/film/` and `src/check/`.

Four words used here:

- A **line** is one `` say`...` `` or `` ask`...` ``.
- A **cue** is a function inside a line. It belongs to the word after it. A function at the end of a line belongs to the end of that line.
- A **step** is what one cue sets going.
- A **journey** is a change in which something travels or is written: a message on a link, a new picture, a command that is typed.

## Where the words lie

A voice gives the start and the end of every word. As long as a line was not spoken, onword estimates these times from the number of syllables. For the built-in voices the estimate of a line is about 8 % off on average. `check` says on its first line which times it used: `estimated voice`, `real voice`, some of both, or `no speech, estimated times` when nobody shall speak.

The first line starts 0.5 s into the film. Every line starts on a frame, a sixtieth of a second.

## When a change starts

- At a word: 0.15 s before the word, so that it is seen when the word is heard.
- At the end of a line: when the line ends.
- Written between two lines: 0.1 s after the first of them, or later, when all that this line set going is over and its last step has stood for 1 s.

Changes in one cue start together. After a journey, the next change in the same cue waits:

- until the journey has arrived, for a change of something that is there;
- 0.4 s longer, for the next journey; 0.74 s after a message that was refused or got lost, which falls first;
- 1 s longer, for a new picture, and for a part that goes to another place, unless the message came to one of the two: then it is what the message brings about, and the second of rest comes after it.

A message has arrived when its front touches the receiver. In the 0.8 s after that it goes in, turns into what the function puts there, or stands before what it has ended. Nobody waits for that. What it ends is another thing after 0.08 s, where such a change usually takes 0.42 s.

`{ lands: true }` turns this round: what is sent sets out early enough to arrive at its word.

When a new part comes in, the others make room before its word, up to 1 s earlier. A new picture in the first words of a sentence comes in the silence before that sentence. What was not in the last picture and is changed before `show`, in the same function, is so from the first frame on: `pic.set({ a: 1 }); show(pic)`. The `.to()` of a `value()` that a state follows glides even then and is seen on its way, so take the `.set()` of the value too. Two pictures do not lie on each other: of the old one no more than a trace is left when the first new thing begins in its place, about 0.25 s after it began to leave.

A picture has room for everything that comes into it until the next `show`, so that `add`, `insert`, `swap` and `remove` move nothing that is there. A line that goes round something has its room too: what comes above or below its row stands beyond the line, and the line stays where it is. The room is there from the start when the picture is nearly complete when it opens. Otherwise it is made late, and that is one move for all, not one for each thing:

- **For the second thing.** What a picture opens with stands in the middle, up to twice as large as normal. It makes room in the silence before the sentence that brings the next thing. In the sentence it opens with, or when that silence is more than 1.5 s before the thing, it makes room together with the thing. What comes after that finds its place free.
- **For something much later.** When the room would hold the picture beside the middle for more than about 8 s, the picture makes it only in the silence before the sentence that needs it, in one slow move of 1 to 1.6 s.

A picture moves twice only when the same things, with nothing coming in, would otherwise stand off the middle for more than 8 s, or nearer to the edge than to the middle for more than 4 s. Things that come one after the other fill the room without a second move. Its size changes at one of the two moves, not at both.

The limits were found by looking at the examples and at 54 films of a course (`OPENING`, `LATER` and `AT_EDGE` in `src/layout/measures.js`):

| the opening stays as it is | why |
|---|---|
| when it stands for less than 1 s before the next thing comes | it would set out before it was seen |
| when it takes more than 45 % of the whole picture | it is the subject already; in a film where it was 47 %, the parts of a frame shifted against each other as the frame grew, right after it had come |
| when it is less than 230 px across and 130 px down off the middle, and would be less than 1.25 times as large | a move that nobody can give a reason for is worse than a picture that is a little off |
| in its size, when it stays from the picture before and was smaller there | type that grows and shrinks again looks like a mistake |

One box with an icon is then a third of the frame wide and half of it high. Larger than that, it left no air round it.

## How long a change lasts

| Change | Seconds |
|---|---|
| colour, state, text or icon | 0.42 |
| a part comes in or leaves | 0.5 |
| a part moves to another place | 0.8, longer for a long way |
| the camera moves (`zoom`) | 1.2, and longer the nearer it goes: 2.4 for a hundredfold |
| `.to()` of a value, a state in a drawing, a count, a dot, a line, a curve, the window of axes, a plane, the present of a ruler | as long as the words up to the next cue, 0.6 to 2.4 |
| the same between two lines | 0.8 |
| a wave over more than eight things, a walk along things | as long as the words up to the next cue, 0.6 to 4 |
| `.run()` | up to the end of the sentence, or `{ d: 6 }` |
| `.flow()` | goes on until another change of the same value or link |
| `.run(10, { lands: true })` of what flows | from the word at which it began to flow up to this word, at the rate that follows from it |

A `.to()` is over 1 s before the next cue when something travels in one of the two, so that no word waits for it. Near the end of a sentence it goes on into the silence, up to 1.4 s in all, when the next cue leaves the time. `{ d: 4 }` sets the seconds, also when the next cue comes sooner; the next line waits for its end. `.to()` starts and ends softly; a state in a drawing goes at one pace all the way with `{ even: true }`. A `.to()` that is too fast to follow is not made longer: `onword check` names the seconds that it needs.

What `.flow()` moves is no step: nothing waits for it, and it is heard only at the values that its `sound` names. `onword check` measures how fast it goes, and takes it as something to look at for 8 s after each word that starts or changes it; after that only a picture that becomes another one by it, such as a line that grows, still counts as change.

A long way of a part takes longer, so that an eye can follow it: at its fastest, a thing goes 800 px in a second, a dot or a mark without words 1,200 px. The picture is 1,920 px wide. When a part would need more than 1.8 s for its way, it goes out where it stands and comes in at its new place. A message on a link always travels.

## The rests

After the last word of a sentence there is at least this much silence:

| Before | Seconds |
|---|---|
| the next sentence of the same line | 0.65 |
| the next line | 0.85 |
| a line of the other speaker | 1.0 |
| whatever follows a question | 1.15 |

The narration also waits for the picture:

- A step stands for 1 s before the next one, when something travels in one of the two. `` say.quick`...` `` leaves this second out. A change of which nothing is seen, such as a state that a drawing does not show yet, is no step: nothing waits for it.
- The next line waits until what is moving has come to rest and new words on the screen can be read: 0.22 s for a word, 1.7 s at most.
- `film(title, { rest: 1.4 }, ...)`: every picture stands still for 1.4 s before the next one takes its place, counted from when the last thing in it has come to rest. A result that comes with the last word gets the time to be read, and what came early costs nothing. Without it that is 1 s, and a ring or the camera may still be on its way. Write it at the head of every new film; one that is finished gets longer by it, by up to 2 %.
- `rest(3)` between two lines is the same for one picture that needs longer, 3 s here, and for a change in the same picture.
- `pause()` adds 1 s after the line before it, `pause(2)` adds 2 s. It is for the voice: nobody speaks while something flows. Before a new picture it is the wrong word, because it counts from the last word also where the picture has stood for long, and most of a short one passes there anyway.
- `think(8)` is a rest of 8 s in which the viewer finds an answer. A pause sign shows how much of it is left, because a film that only falls silent looks like one that hangs. Someone who watches alone can stop the film where they want, so leave it out there; it is for a film that is shown to a room.
- `part('What does it cost?')` rests on its card for 1 to 3 s, by the number of its words, and as long again when it shows what the part before it found, with the list or without it.
- After the last line the picture stands for 2 s.

What goes away and comes back after a `part()`, or after a rest of 3 s and more, is no remark: a film that lets its viewer recall something shows it again.

A sentence is never stretched. Longer rests are made by cutting the voice in its own silence: between two sentences, by up to 6 s, or after a comma or a colon where the voice is silent for 0.3 s or more, by up to 0.6 s.

## Why the body of a film runs more than once

How far a message travels is known only when every part has its place, and the places follow from the whole film. Which line finds no room to go round something is known only then too. So onword runs the function you give to `film()` two to five times. Each run uses the distances, times and lines that the run before it found, until they no longer change.

For this the function must do the same each time. It must not use `Math.random` or the time of day. `make` builds the film several times, side by side, and stops when two of them differ.

## What refuses a film

These limits are about time. `check` names the line, and a repair, for each.

| Refused | Limit |
|---|---|
| nobody speaks, and no `rest()`, `pause()` or `{ d }` asked for it | more than 2 s, or 2.6 s when a new picture comes in that silence, when the picture makes room in it, or after the last sentence, where the 2 s for which the last picture stands are not counted |
| the picture stands still while the narrator speaks | more than 8 s of speech |
| something with words on it goes too fast | more than 1,500 px a second |
| something without words goes too fast | more than 4,000 px a second |
| a change comes after its word, because something else is still on its way | more than 1 s |
| a long sentence | more than 22 words |

The seconds that you write as `{ d }` are to be watched: up to 6 s of them in a silence do not count, whether a value, a drawing or the camera moves. `rest()` and `pause()` come on top of them.

A ring or a focus starts the count of the still picture again, because the eye goes there. So a reason of several sentences can be told over one picture: ring what each of them is about. When nothing but rings comes for more than 25 s, that is a remark.

With estimated times the first two limits are 1.9 s (2.5 s) and 6.8 s. So most of what passes without a voice also passes with it. Not all does: words come later or sooner than estimated, and a change can then stand too close to another. `check` says when it judged with estimated times, and `make` looks again with the spoken ones before it draws. What goes as long as the words about it, and has more than 85 % of the highest speed, is a remark until then: with `{ d }` it no longer depends on the voice.

A film of a minute or more that is silent for more than 35 % of its time, from 0.25 s after the last word of a line to the first of the next one, gets one remark: the share, how many rests are over 2.5 s, and the five longest that no `think()` asks for. Finished films are silent for 27 to 33 %. A rest looks right at each place, and only all of them together make a film slow; the card of a part takes 7 to 10 s.

Everything else that `check` says about the pace is a remark and does not refuse the film.

### Words that nobody can read

`check` looks at every word on the screen 20 times a second, also in the drawings of the film's own, and remarks on three things that a picture at rest does not show:

- A text that flashes: it is seen for less than 0.45 s, and gone. Most often a number chooses the words, and on its way from the first to the third the second is seen.
- A new text that goes before it can be read. It needs 0.15 s, and 0.25 s for each of its words, from when it is complete. Words that the voice says at that moment, or that stood long enough before, need nothing.
- Two texts that lie on each other for 0.15 s or more while one gives way to the other.

What comes last in a picture is mostly its result, often one number, and it has to be found and understood before the next picture takes it away: from when it has arrived 1.4 s, or as long as the words take to read that the voice does not say. `check` names each picture that goes sooner, what came last and for how long it stood. Mostly it can come earlier in its sentence. `rest: 1.4` at the head of the film gives every picture these 1.4 s, and where the words take longer to read, `check` says how long a `rest()` they need. Of more than ten such pictures it tells the number and the five worst (`--all`: each). The card of a part, the marks of an axis, a clock and what the next picture has as well do not count.

A number that counts, words that somebody writes, a card on its way, the same words in the next picture and what fades with its picture are none of these.

### A drawing in the upper part

A drawing of the whole screen (1920 × 1080) that uses less than 8 % of it for more than 5 s is a remark, and so is one that holds nothing below 62 % of the height for 6 s or more: parts are made as large as may be by onword, a drawing is not.

## What comes when

A viewer reads everything that is on the stage, also what nobody speaks of yet, and misses what is said meanwhile. So `check` begins with a short list of the sentences with which too much comes, or something too early:

- three or more things at once, at the start or at a sentence. Equal things, such as three pods, are one; so is a frame with its title and one thing in it; a line between two things does not count.
- a thing at the start, beside another, that the first sentence neither names nor uses.
- a thing that comes later, and is named or used more than 4 s after that.

The list is a hint. It refuses nothing, and it is not there when no sentence has either. It reads words and not meanings: a thing that the narration calls by another name than the screen does can be in it wrongly. `--all` lists every sentence with which something comes.

## What still stands

The picture can contradict the words without any change that is wrong: a label, a colour or a cut line is left over from an earlier sentence, and nobody took it back. `check --story` prints the storyboard, with what each sentence changes, and below it a second list for this:

```
 38  104.0  It applies the same again, but as revision three.     "release web-test: revision 2" (32)
```

The frame has been called "revision 2" since sentence 32. A row is there only for a sentence that names a thing which an earlier sentence changed, and it tells the state (at work, a tick, a cross, grey, an outline, cut, pale), what the colour means in this film, the second line, a new name, how many of a crowd look how, and the pieces that differ from the rest. What a thing has had from the start is told once, where it is named first. With a new picture everything is told that is left over from the one before, named or not.

The list does not know whether a row agrees with its sentence, and most rows do. Read it once before `make`: about one sentence in three has a row. What no sentence names is not in it.
