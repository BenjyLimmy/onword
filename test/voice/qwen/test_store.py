"""The keys under which takes and verdicts are kept."""

import json
import unittest

import numpy as np

from clips import clip_for, clip_key
from store import Store, save_json, save_sound, take_key, verdict_key
from support import temp_folder, words_in
from takes import ASKING, piece


class Keys(unittest.TestCase):
    """Whoever changes one of these keys on purpose writes the new one here."""

    def setUp(self):
        text = "One of them is out."
        line = dict(who="narrator", text=text, w=words_in(text))
        self.piece = piece(dict(line=line, before=[]), 0, len(line["w"]))

    def test_the_key_of_a_take_stays_the_same(self):
        meaning = "with another key every line that was ever spoken is spoken again"
        self.assertEqual(take_key(self.piece), "ce2f4cad791d9aec9113", meaning)

    def test_a_take_of_a_question_that_has_to_rise_follows_another_clip_of_the_learner_only(self):
        self.assertEqual(clip_for("learner", 1).seconds, None)
        self.assertLess(clip_for("learner", ASKING[0]).seconds, 7)
        self.assertEqual(clip_for("narrator", ASKING[0]), clip_for("narrator", 1))
        asking = clip_for("learner", ASKING[0])
        self.assertNotEqual(clip_key(asking), clip_key(clip_for("learner", 1)))
        self.assertTrue(asking.text.endswith("?"))

    def test_the_key_of_a_verdict_stays_the_same(self):
        meaning = "with another key every take that was ever spoken is checked again"
        self.assertEqual(verdict_key(self.piece), "ebf6905eff98e5571755", meaning)


class VerdictsThatWereKeptBefore(unittest.TestCase):
    """Nobody had asked for the melody of a question when they were made."""

    def keep(self, text):
        """A kept verdict on a take that falls. Returns the store and the piece it is of."""
        store = Store(temp_folder(self))
        line = dict(who="learner", text=text, w=words_in(text))
        take = piece(dict(line=line, before=[]), 0, len(line["w"]))
        pitch = np.linspace(300, 180, 24000)
        sound = (0.3 * np.sin(2 * np.pi * np.cumsum(pitch) / 24000)).astype(np.float32)
        words = [[word.shown, 0.2 * n, 0.2 * n + 0.2] for n, word in enumerate(line["w"])]
        self.file = store.verdict(verdict_key(take))
        save_sound(store.take(take_key(take)), sound)
        save_sound(self.file.with_suffix(".wav"), sound)
        save_json(self.file, dict(over=False, faults=[], words=words, mids={}))
        return store, take

    def test_a_question_is_measured_once_and_its_sound_stays(self):
        store, take = self.keep("So both have to go?")
        sound = self.file.with_suffix(".wav").read_bytes()
        self.assertEqual(store.read_verdict(take)["rises"], [[0, 5, 0.0]])
        self.assertEqual(json.loads(self.file.read_text())["rises"], [[0, 5, 0.0]])
        self.assertEqual(self.file.with_suffix(".wav").read_bytes(), sound)

    def test_any_other_line_is_left_as_it_is(self):
        store, take = self.keep("So both have to go.")
        before = self.file.read_bytes()
        self.assertNotIn("rises", store.read_verdict(take))
        self.assertEqual(self.file.read_bytes(), before)
