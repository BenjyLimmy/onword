"""A film that changes while its job waits for others: it is spoken as it is when its turn comes."""

import contextlib
import io
import json
import sys
import unittest
from unittest import mock

import numpy as np

import voice
from questions import rising_ends
from support import temp_folder

ONE = dict(who="narrator", text="One of them is out.", line=3)
TWO = dict(who="narrator", text="Two of them are in.", line=5)
THREE = dict(who="narrator", text="Three of them are new.", line=6)


class TurnAfterWaiting:
    """A place in the queue of a job that had to wait and is not interrupted."""

    waited = True

    def __init__(self, lines, say, folder, film=None, kind="voice"):
        pass

    def due(self, _lines):
        return False


class SilentSpeaker:
    """Speaks takes of silence and remembers the texts it was asked for."""

    def __init__(self):
        self.texts = set()

    def speak(self, rows):
        self.texts |= {text for _, text, seed in rows if seed == 1}
        return [(np.zeros(2400, np.float32), True) for _ in rows]


def _find_nothing_wrong(takes, _sounds):
    """Every word is right, and no question rises at its end."""
    return [
        dict(
            audio=audio,
            words=[[word.shown, 0.0, 0.1] for word in piece["w"]],
            faults=[],
            mids={},
            open=[],
            said={},
            rises=[[first, end, 0.0] for first, end in rising_ends(piece["w"])],
            off=0,
            far=0,
            pace=3,
            pitch=100,
        )
        for piece, audio, _ in takes
    ]


class LinesThatCannotBeSpoken(unittest.TestCase):
    def test_each_is_refused_with_what_helps_and_nothing_is_spoken(self):
        folder = temp_folder(self)
        out = folder / "out.json"
        long = dict(who="narrator", text="One of them is out. " * 24, line=5)
        silent = dict(who="learner", text="...", line=6)
        code = voice.make(dict(lines=[ONE, long, silent]), out, folder / "store")
        result = json.loads(out.read_text())
        self.assertEqual([code, result["lines"]], [2, [None] * 3])
        first, second = result["refused"]
        self.assertEqual([first["index"], second["index"]], [1, 2])
        self.assertEqual(
            first["what"],
            "this line has 479 characters as it is spoken, and the voice can hold 450",
        )
        self.assertIn("two lines", first["fix"])
        self.assertIn("nothing to say", second["what"])


class FilmsThatChange(unittest.TestCase):
    def setUp(self):
        self.folder = temp_folder(self)
        self.film = self.folder / "film.js"
        self.film.touch()
        self.speaker = SilentSpeaker()
        stand_ins = mock.patch.multiple(
            voice,
            Speaker=lambda: self.speaker,
            Sounds=lambda: None,
            judge=_find_nothing_wrong,
            guard=lambda boss: None,
            limit_memory=lambda: None,
            free_memory=lambda: None,
        )
        stand_ins.start()
        self.addCleanup(stand_ins.stop)
        turn = mock.patch("turn.Turn", TurnAfterWaiting)
        turn.start()
        self.addCleanup(turn.stop)

    def again(self, *lines):
        """A command that writes these lines as the lines of the film now."""
        now = self.folder / "now.json"
        now.write_text(json.dumps(dict(lines=lines, terms={})))
        return ["cp", str(now)]

    def make(self, again, *, lines_read_at=0):
        """Speaks a film that had the lines ONE and TWO when its job was started. Returns the exit
        code, what stands in out.json, and what was printed."""
        job = dict(lines=[ONE, TWO], terms={}, film=str(self.film), again=again)
        job["since"] = lines_read_at
        out = self.folder / "out.json"
        with contextlib.redirect_stdout(io.StringIO()) as printed:
            code = voice.make(job, out, self.folder / "store")
        return code, json.loads(out.read_text()), printed.getvalue()

    def test_a_film_that_changed_meanwhile_is_read_again(self):
        code, result, _ = self.make(self.again(ONE, THREE))
        self.assertEqual(code, 0)
        self.assertEqual(result["script"], [ONE, THREE])
        self.assertEqual(len(result["lines"]), 2)
        self.assertEqual(self.speaker.texts, {ONE["text"], THREE["text"]})

    def test_a_film_that_nobody_touched_is_not_read_again(self):
        code, result, _ = self.make(
            self.again(ONE, THREE), lines_read_at=self.film.stat().st_mtime
        )
        self.assertEqual(code, 0)
        self.assertNotIn("script", result)
        self.assertEqual(len(result["lines"]), 2)
        self.assertEqual(self.speaker.texts, {ONE["text"], TWO["text"]})

    def test_a_film_that_cannot_be_read_now_is_spoken_as_it_was(self):
        refuse = "import sys; sys.exit('line 4: a bracket is missing')"
        code, result, printed = self.make([sys.executable, "-c", refuse])
        self.assertEqual(code, 0)
        self.assertNotIn("script", result)
        self.assertEqual(len(result["lines"]), 2)
        self.assertEqual(self.speaker.texts, {ONE["text"], TWO["text"]})
        self.assertIn("line 4: a bracket is missing", printed)

    def test_a_question_that_never_rises_is_told_and_refuses_nothing(self):
        question = dict(who="learner", text="It is quick. So both have to go?", line=9)
        code, result, printed = self.make(self.again(ONE, question))
        self.assertEqual(code, 0)
        line = result["lines"][1]
        self.assertEqual([line["faults"], line["flat"]], [[], ["So both have to go?"]])
        self.assertEqual([line["takes"], result["lines"][0]["flat"]], [9, []])
        self.assertIn("its question does not rise at the end", printed)

    def test_a_line_that_was_spoken_before_is_not_spoken_again(self):
        self.make(self.again(ONE, THREE))
        self.speaker.texts.clear()
        self.make(self.again(ONE, TWO))
        self.assertEqual(self.speaker.texts, {TWO["text"]})
