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


def _hear(takes, wrong=()):
    """The verdicts on some takes, in which these spellings are wrong. No question rises at its end.
    """
    return [
        dict(
            audio=audio,
            words=[[word.shown, 0.0, 0.1] for word in piece["w"]],
            faults=[
                (place, word.shown, f"heard [{word.said}]")
                for place, word in enumerate(piece["w"])
                if word.said in wrong
            ],
            unheard=[],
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


def _find_nothing_wrong(takes, _sounds):
    return _hear(takes)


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


def _without_models(test, judge=_find_nothing_wrong):
    """The models are stood in for while a test runs. Returns the speaker."""
    speaker = SilentSpeaker()
    stand_ins = mock.patch.multiple(
        voice,
        Speaker=lambda: speaker,
        Sounds=lambda: None,
        judge=judge,
        guard=lambda boss: None,
        limit_memory=lambda: None,
        free_memory=lambda: None,
    )
    stand_ins.start()
    test.addCleanup(stand_ins.stop)
    turn = mock.patch("turn.Turn", TurnAfterWaiting)
    turn.start()
    test.addCleanup(turn.stop)
    return speaker


class WordsThatAreRefused(unittest.TestCase):
    """A word that no take has right is spelled as it was said right in other films."""

    def make(self, text, wrong, terms=None):
        """Speaks one line with these terms, whose words are wrong in these spellings. Returns the
        exit code, the line of out.json, and what was printed."""
        folder = temp_folder(self)
        self.speaker = _without_models(self, lambda takes, _sounds: _hear(takes, wrong))
        job = dict(lines=[dict(who="narrator", text=text, line=4)], terms=terms or {})
        answers = []
        for cached in (False, True):
            with contextlib.redirect_stdout(io.StringIO()) as printed:
                code = voice.make(job, folder / "out.json", folder / "store", cached)
            answers.append((code, json.loads((folder / "out.json").read_text())["lines"][0]))
            if not cached:
                told = printed.getvalue()
        self.assertEqual(*answers, "what is kept gives another answer:")
        return *answers[0], told

    def test_the_next_spelling_of_the_lexicon_is_tried_by_itself(self):
        code, line, told = self.make("Look into PostgreSQL now.", ["Postgres"])
        self.assertEqual([code, line["faults"]], [0, []])
        self.assertEqual(line["spelled"], {"PostgreSQL": ["Postgres", "post gress"]})
        self.assertIn("PostgreSQL: refused as 'Postgres', now as 'post gress'", told)

    def test_the_spelling_of_the_film_goes_before_those_of_the_lexicon(self):
        terms = {"PostgreSQL": "post-grease"}
        _, line, _ = self.make("Look into PostgreSQL now.", ["post-grease", "Postgres"], terms)
        self.assertEqual(line["spelled"]["PostgreSQL"], ["post-grease", "Postgres", "post gress"])

    def test_when_none_helps_all_that_were_tried_are_told(self):
        code, line, _ = self.make("Look into RBAC now.", ["RBAC", "are back"])
        self.assertEqual(code, 2)
        self.assertEqual([word for word, _, _ in line["faults"]], ["RBAC"])
        self.assertEqual(line["spelled"], {"RBAC": ["RBAC", "are back"]})

    def test_a_second_word_that_is_wrong_is_found_in_the_same_run(self):
        text = "PostgreSQL keeps what Zorp has."
        code, line, _ = self.make(text, ["Postgres", "Zorp"])
        self.assertEqual([code, line["faults"][0][0]], [2, "Zorp"])

    def test_words_together_have_a_spelling_that_the_same_word_elsewhere_has_not(self):
        _, line, _ = self.make("It can read what has not been read.", ["read"])
        self.assertEqual(line["spelled"], {"read": ["read", "red"]})
        self.assertIn("It can read what has not been red.", self.speaker.texts)


class FilmsThatChange(unittest.TestCase):
    def setUp(self):
        self.folder = temp_folder(self)
        self.film = self.folder / "film.js"
        self.film.touch()
        self.speaker = _without_models(self)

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
