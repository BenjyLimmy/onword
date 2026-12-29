---
name: explainer-video
description: "Makes a narrated film with animated diagrams and voices, from the question to a finished and checked mp4: a study film to learn from (how something works, a design and its trade-offs) or an answer film (what a change did, why something broke). Use for 'make a video about X', 'explain X as a video', 'a video for this lesson', or when a text or a diagram is to become a video."
argument-hint: "<the idea to explain> [for <viewer>]"
---

# explainer-video

This skill decides what a film says, and checks that it is true and that it teaches. The **onword** skill makes it: read "First the movement" and "Tell one thing at a time" in its `SKILL.md` before section 3, and all of it before section 5. What is not installed here lies under `skills/` in https://github.com/BenjyLimmy/onword.

## 1. Which kind

- **Study film**: the viewer wants to learn, study, understand or prepare. Follow [STUDY.md](../teach/STUDY.md), whole: the exit test first, the way through one decision, proof by fresh agents. The rest of the **teach** skill is for a course of several sessions. When in doubt, it is this kind.
- **Answer film**: the viewer wants to know one thing about one case. It holds the whole answer: for a fix or a change, what was wrong, each part of what was changed, and what would still fail without that part. It shows that failure, names the part on screen, then shows the same case go well; the real settings and lines of code come after. Measured numbers for each part stand in one table at the end, each beside its cause.
- **Trial**: one picture or 20 s, only to show what the tool can do, and never handed over as something to learn from.

Write down who watches, what they already know, and the sentence they can say afterwards. Two ideas are two films; a subject with several decisions is a series, one film for each. The length follows the content: a minute holds about ten sentences, and one decision taken to its bottom fills about a quarter of an hour. When the user sets a shorter one, answer fewer questions, not thinner ones. Ask the user only when the request leaves this open.

## 2. Facts, and the table of failures

Take every fact from a source you opened: documentation, code, a measurement, a live read. What stood only in a search result was not opened, and is not said. Keep a list of claim and source. A quotation counts only when its words are found in the source. A text or a diagram from the user is a claim, not a source: check it, and tell the user where it does not hold. List what the film leaves out. Real things, real names, no metaphor.

**Your own reasoning needs a source too.** Before the script, play the subject through in a table of failures: a row for each case in which something stops, is left out, happens twice, comes late or grows large. Its columns are what decides here (what each store holds and what still arrives, how long or loaded each part is, how much has to be looked at), and always who notices.

- Say first what is promised (what, to whom, from when on), and hold each failure against that. The reason that everybody gives is often not the one that decides.
- Take the numbers of the case, not the defaults of a manual: does the obvious way really fail at this size, and at which moment? If the user names none, take a typical one, and let the film say so: "take a shop with two tills".
- **Run what can be run.** By hand you try the cases you had thought of; a small program tries all pairs of values, or every order of the steps with two workers and two crashes. What depends on chance, such as who has to wait, gets random arrivals and lengths and many seeds: even ones hide the faults that come from two things at once. A way is turned down only when it loses on nearly every seed; otherwise the film says how often.
- Code that will stand on screen is run, and gets a column: what it answers in each row. Ask before you install something for that.
- What was reasoned and not run is spoken without a number, and what differs from machine to machine with "about".
- Ask of each protection whether it holds against an accident only, or against intent too.
- Hold every absolute word of the film (never, cannot, only, all) against the whole table.
- At the end build what the film's sentences say and nothing else, and run the failures through that: a sentence can have lost the word that saves the case.

## 3. The thought chooses the picture

A map of boxes to which each sentence adds one more is a tour, and teaches nothing. It may open a film or close it. For all between, ask whether the thought is about place, time, amount or order:

| The thought | The picture (`onword patterns`, `onword parts`) |
|---|---|
| this way fails, that one does not | the same case run twice: `two-designs`, `again`, `side-by-side` |
| it stops between two steps | `system`: the line that runs is lit, and beside it stands what each store holds at that moment |
| one map in which each sentence changes a few things | `board`: a step is one `.to({ … })`, what it causes a second one at a later word, a case that starts again a `.jump({ … })` |
| what comes before what, who waits | `sequence`, `over-time` |
| "until", "while", "again", "which first" | `timeline`: rows on one axis, crossed by the one line that decides; not the map |
| a state only moves forward | `graph`, with the way back refused |
| more comes in than goes out | `queue`, with the rate as a number that changes |
| how much is needed, and with one lost | a curve on `axes` with the line of what is there; `few-to-many` |
| what is given up for what, or turns into what | two amounts, moved by one `value` |
| which alternative, and when | `timeline`, a row for each: what the line hits turns red, and what is lost stands at the end of its row. Then a table with the case for each: `trade-off` |
| a thing whose look, length or place is the point | a drawing of it, with `custom`. What is too small to be seen at its true size is drawn a second time, near, with a scale beside it |
| one of many is looked for | `halving`; or closed places that open one by one, because the viewer sees at a glance what a program has to read |
| the same pattern in another system | `laid-on`: the shape stays, the names change |
| say it yourself | only the questions stand there for one rest, then the picture |

A study film is divided with `part()`, each with what it `found`, and usually needs three of these or more: one drawing may carry the thing itself through the whole film, but an amount, a moment and a choice between ways each want a picture of their own. An icon with a name gives nothing to think about: show what a store holds, and which line runs. What happens more than once (a crash, a copy) is one function in the file, so that it looks the same each time.

## 4. The words first

No code yet: a row for each sentence with its picture, in place of the row that onword describes. Write them with [rows.py](rows.py), one line a row; it numbers them for the exam and your notes. Without arguments it prints its form.

```
@crash n: Between the two, the shop stops. || the light goes from "save" to "send" and out. shop: red, stopped at "send". database: order 7. mail: empty
```

- **The picture column says all that stands there** at the end of the sentence, each store with its content; never "the same".
- **Where something moves, the picture column says what moves and why, and then how it ends.** What is still moving when the sentence ends gets a row `pause`.
- **One row holds the answer of the film.** Begin its picture with ANSWER: it is a movement of the thing itself, with the most room and time.
- A sentence that says what something does *not* do shows the case in which that hurts.
- A case that starts again gets a new name or number, and it stands in the picture.
- `## Part 2: What does it cost? (found: a second wage)` is the card of a `part()`, with what the part before it `found`. So no sentence says that again.
- A row `think 8` follows the attempt: there the listener of the exam below stops and answers. The film goes on without it, because the viewer can stop it.

Then the rows are examined, and those that you mend are examined again. Whoever wrote them hears what was meant and not what is said, so do these passes yourself only if you cannot start a fresh agent, and say so at the end; then hold each row against each rule, which finds more than an exam whose answers you know.

1. `onword words WORDS.md` tells the length, and which sentences are long, hard or absolute.
2. **A fresh agent hears them** with `rows.py hear`, one stretch at a time, and at each time to think writes down its own answer before it asks for the next. For a study film it then takes the exam, `rows.py exam`. It gets these two commands and not the files, which hold the answers. It adds two questions that the title promises to answer. For an answer film it says what was wrong, what was changed and what each part is for.
3. Another one holds each row against the table of failures.
4. Somebody reads the picture column alone, from the top. They look for a thing that no sentence has named yet, that goes back after it happened or is gone without a word; for an answer before its question, a picture that says the opposite of its sentence, and a heading or a cell that was true for the case before.

## 5. Make it

Go on as onword says under "Work like this". Beside that:

- **Hold each row against its frame**, with `onword look film.js --words`. Write down for each, from the frame and not from the file, what differs and why. "The worker does the work and dies" over an empty store is a fault that no check finds.
- **Look at every movement**, with `onword look film.js --strips`: what vanishes and comes back, or is red before its time, is right again at the end of its sentence.
- **Look at the picture of each question alone**: is what stands there true, and can the answer be read off it?
- **Name your three weakest pictures**, and mend them. Then `onword make`.

## 6. Have it checked

Each by a fresh agent, never by the one that made it; if you cannot start one, as in section 4.

- **The viewer** gets only the mp4: `onword look film.mp4 --every 2`, `--words`, and `--from 60 --to 64 --every 0.2` where something moves. It lists each picture that says something else than its words. For a study film it takes the exam again and lists every "why" left open; for an answer film it says what it understood. What is missing is a fault of the film.
- **The facts**: every claim of the voice and of the picture against its source and the table of failures. `check` and a viewer do not find wrong facts. Words that a checker proposes go through the table like any others.

Mend, `make` again, look where `onword look new.mp4 --against old.mp4` says that the two differ, and repeat the check that failed.

## 7. Hand it over

Give the path of the mp4, what the film leaves out, and for a study film its exit test, with the days on which it comes back. Say that nobody has listened to it. Publish or send it only when the user asks for that.

A fault of the tool is mended in the tool, or reported there.
