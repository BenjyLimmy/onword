# /// script
# requires-python = ">=3.11,<3.13"
# dependencies = [
#     "mlx==0.33.0",
#     "mlx-audio[tts]==0.6.13",
#     "mlx-whisper==0.4.3",
#     "phonemizer-fork==3.3.2",
#     "espeakng-loader==0.2.4",
#     "soundfile==0.14.0",
#     "scipy==1.18.1",
#     "numpy==2.2.6",
#     "tokenizers==0.23.3",
# ]
# ///
"""Spoken lines in; for every line one checked wav and the time of every word out.
`onword voice` and `onword make` run it.

  uv run voice.py lines.json out.json --folder=<path>
            speaks and checks what that folder does not hold yet, and keeps it there, by content
      --cached        only what the folder holds: no model is loaded, nothing is spoken
      --parent=<pid>  ends when this process has ended
  uv run voice.py --words lines.json [out.json]
            how every unusual word will be said; or writes `guessed` and `refused` of out.json.
            No model is loaded
  uv run voice.py --look
            names the models that are not on this computer; exit 1 when there are any
  uv run voice.py --fetch
            fetches them, 8.7 GB for all

lines.json
  lines     [{ who: "narrator" | "learner", text, line?, say? }]   line: its number in the film
            file, for the progress; say: the text as an author spells it for the voice
  terms?    { kubectl: "cube control", "been read": "been red" }   a word, or words together
  film?, kind? ("voice", "make"), since? (seconds), again?
            a job that had to wait and whose film file is newer than `since` runs `again <a file>`
            when its turn comes, which writes there a lines.json of the film as it is now; a
            waiting "voice" ends when a newer job for the same film comes, and leaves it its place

out.json
  lines     [{ wav, duration, words: [[from, to], ...], faults, takes, flat, spelled, pitch } or null, ...]
            times from the start of the wav; faults: [[word, what is wrong, in how many takes]],
            only when every take of a sentence was refused, then this is the best of them; flat:
            questions that sound like a statement in every right take, which refuses nothing;
            spelled: { word: [spelling, ...] } of words that were refused in one spelling and then
            spoken in another, the last one is heard; pitch: [Hz, the usual of this voice]
  guessed   [{ word, say, why }]       words that no list knows
  ways      [{ word, lines, heard }]   names said in two ways
  spoken    seconds of sound; rounds; waited: seconds for other films
  refused   [{ index, what, fix }]     lines that cannot be spoken as they are written: then
            nothing is spoken
  missing   models that are not on this computer, when something is left to speak
  script?, terms?
            the lines and terms that were spoken, when they are not those of lines.json: the film
            was read again

Exit 0: every line passed. 2: written, but a line failed every take, or is refused. 3: --cached, and a line is not
in the cache. 4: nothing was spoken, a newer job for this film has taken the place in the queue.

A line is spoken in one breath, so a changed line changes no other. When its first take is wrong, or
far from the usual pitch, two more are spoken and the right one nearest to the usual voice is used;
only when all three are wrong is the line joined from sentences, and only what no take has right is
spoken again. A word that is wrong in all of these is spelled as it was said right in other films
(`or` in lexicon.json), and the line is spoken anew. A question that expects yes or no, or has no question word, has to rise at its end:
when it does not, eight more takes are spoken and the nearest one that rises is used. One model in memory at a time; the process ends itself before it grows too large."""

import argparse
import json
import os
import pathlib
import sys

import turn
from job import is_outdated, read_again
from machine import (
    footprint,
    free_memory,
    guard,
    later,
    limit_memory,
    seconds_spent,
    timed,
)
from models import fetch_models, missing_models
from result import line_result, two_ways
from rounds import keep_takes, keep_verdicts, takes_to_judge, takes_to_speak
from script import Script
from settings import SAMPLE_RATE
from spelling import LinesRefused, lines_of, spellings_tried, unknown_words
from store import ROWS, Store, save_json

FAILED = 2
MISSING = 3

# What follows loads numpy and the models: a run that only reads the cache does without, which is
# half a second.


def Sounds():
    import sounds

    return sounds.Sounds()


def Speaker():
    import speaker

    return speaker.Speaker()


def judge(items, sounds):
    import verdict

    return verdict.judge(items, sounds)


def tell(text):
    print(text, flush=True)


def _label(line):
    return f"line {line['line']}".ljust(9) if "line" in line else ""


def _short(text):
    return text if len(text) < 64 else text[:60].rsplit(" ", 1)[0] + " ..."


class Session:
    """Speaks and checks what a script still needs, one round after the other."""

    def __init__(self, script, boss):
        self.script = script
        self.store = script.store
        self.boss = boss
        self.turn = None
        self.told = set()  # the lines whose end is reported
        self.spoken = 0.0  # seconds of sound
        self.rounds = 0

    def run(self):
        script = self.script
        guard(self.boss)
        tell(f"  {len(script.lines)} lines, {script.missing()} to speak")
        sounds = later(Sounds)
        self.told = script.ready()
        film = script.job.get("film")
        kind = script.job.get("kind", "voice")
        self.turn = turn.Turn(script.missing(), tell, self.store.folder, film, kind)
        limit_memory()
        self._follow_film()
        while script.need:
            self.rounds += 1
            if not self._speak():
                self._follow_film()
                continue
            verdicts = judge(takes_to_judge(self.store, script.need), sounds)
            wrong = keep_verdicts(self.store, script.need, verdicts)
            script.renew()
            self._report(wrong)

    def _follow_film(self):
        """After waiting: the lines of the film as it is now. The one that was waited for may also
        have spoken these very lines."""
        script = self.script
        job = script.job
        fresh = read_again(job) if self.turn.waited and is_outdated(job) else None
        changed = False
        if fresh:
            job["since"] = fresh["since"]
            changed = (fresh["lines"], fresh["terms"]) != (job["lines"], job.get("terms", {}))
        if changed:
            try:
                script.read(fresh)
            except LinesRefused as error:
                changed = False
                tell(
                    "  the film has changed, and has a line that cannot be spoken, "
                    f"so the lines are spoken as they were: {error}"
                )
        script.renew()
        if changed:
            self.told = script.ready()
            tell(
                "  the film has changed while this waited: "
                f"now {len(script.lines)} lines, {script.missing()} to speak"
            )

    def _speak(self):
        """Speaks what is missing. False: the film was changed while a shorter job went first. What
        is spoken is kept then, and the rest is asked for anew."""
        rows, count = takes_to_speak(self.store, self.script.need)
        speaker = None
        for start in range(0, len(rows), ROWS):
            left = {id(row["line"]) for row in rows[start:count]}
            if self.turn.due(len(left) or 1):
                speaker = None
                free_memory()
                tell("  a shorter job goes first")
                self.turn.give()
                if is_outdated(self.script.job):
                    return False
            if not speaker:
                with timed("load the voice"):
                    speaker = Speaker()
            with timed("speak"):
                batch = rows[start : start + ROWS]
                spoken = speaker.speak([(row["who"], row["text"], row["seed"]) for row in batch])
                keep_takes(self.store, batch, spoken)
            for audio, _ in spoken:
                self.spoken += len(audio) / SAMPLE_RATE
        if rows:
            speaker = None
            free_memory()
        return True

    def _report(self, wrong):
        for i, (entry, parts) in enumerate(zip(self.script.lines, self.script.plans)):
            if i in self.told:
                continue
            line = entry["line"]
            if parts is None:
                reasons = wrong.get(id(line))
                if reasons is None:
                    reasons = {
                        word: f"refused as {said[-2]!r}, now as {said[-1]!r}"
                        for word, said in spellings_tried(line).items()
                    } or {"": "not listened to yet"}
                told = [f"{word or 'the take'}: {why}" for word, why in reasons.items()]
                tell(f"  {_label(line)}{'again':11}{'; '.join(told[:2])}")
                continue
            self.told.add(i)
            how = "good"
            if any(part.flat for part in parts):
                how = "flat"
            if any(part.faults for part in parts):
                how = "not right"
            tell(f"  {_label(line)}{how:11}{_short(line['text'])}")


def make(job, out, folder, cached=False, boss=None):
    """job: what lines.json holds. Writes `out` and returns the exit code."""
    store = Store(folder)
    try:
        script = Script(job, store)
    except LinesRefused as error:
        save_json(out, dict(lines=[None] * len(job["lines"]), refused=error.lines))
        return FAILED
    session = Session(script, boss)
    if script.need and not cached:
        session.run()
    lines = [
        parts
        and line_result(store, entry["line"]["who"], parts, spellings_tried(entry["line"]))
        for entry, parts in zip(script.lines, script.plans)
    ]
    waited = seconds_spent.pop("waited", 0.0)
    result = dict(
        lines=lines,
        guessed=unknown_words([entry["line"] for entry in script.lines]),
        ways=two_ways(script.plans),
        spoken=round(session.spoken, 1),
        rounds=session.rounds,
        waited=round(waited, 1),
        missing=missing_models() if None in lines else [],
    )
    if script.job is not job:
        shown = ("who", "text", "line")
        result["script"] = [
            {name: line[name] for name in shown if name in line} for line in script.job["lines"]
        ]
        result["terms"] = script.job["terms"]
    save_json(out, result)
    if session.rounds and os.environ.get("ONWORD_DEBUG"):
        times = ", ".join(f"{name} {seconds:.1f} s" for name, seconds in seconds_spent.items())
        print(f"  peak memory {footprint()[1]:.1f} GB; {times}")
    if None in lines:
        return MISSING
    return FAILED if any(line["faults"] for line in lines) else 0


def look():
    missing = missing_models()
    print("\n".join(missing))
    return 1 if missing else 0


def save_words(job, out):
    """What can be told of the words before anything is spoken."""
    try:
        save_json(out, dict(guessed=unknown_words(lines_of(job))))
    except LinesRefused as error:
        save_json(out, dict(refused=error.lines))
    return 0


def print_words(job):
    lines = lines_of(job)
    for word in (word for line in lines for word in line["w"]):
        if word.kind != "common" or word.said != word.core:
            print(f"{word.shown:18} {word.kind:7} said {word.said!r}")
    unknown = [f"{it['word']}: {it['why']}, said {it['say']!r}" for it in unknown_words(lines)]
    print("\n".join(unknown))


def read_arguments():
    parser = argparse.ArgumentParser(usage=__doc__, add_help=False)
    parser.add_argument("lines", type=pathlib.Path, nargs="?")
    parser.add_argument("out", type=pathlib.Path, nargs="?")
    parser.add_argument("--folder", type=pathlib.Path)
    parser.add_argument("--cached", action="store_true")
    parser.add_argument("--parent", type=int)
    parser.add_argument("--words", action="store_true")
    parser.add_argument("--look", action="store_true")
    parser.add_argument("--fetch", action="store_true")
    asked = parser.parse_args()
    is_about_models = asked.look or asked.fetch
    can_speak = asked.lines and (asked.words or (asked.out and asked.folder))
    if not is_about_models and not can_speak:
        parser.error("it needs lines.json, out.json and --folder")
    return asked


def main():
    asked = read_arguments()
    if asked.fetch:
        fetch_models()
    if asked.fetch or asked.look:
        return look()
    job = json.loads(asked.lines.read_text())
    if asked.words:
        return save_words(job, asked.out) if asked.out else print_words(job)
    os.environ["HF_HUB_OFFLINE"] = "1"
    return make(job, asked.out, asked.folder, asked.cached, asked.parent)


if __name__ == "__main__":
    sys.exit(main())
