"""The keys under which takes and verdicts are kept."""

import unittest

from store import take_key, verdict_key
from support import words_in
from takes import piece


class Keys(unittest.TestCase):
    """Whoever changes one of these keys on purpose writes the new one here."""

    def setUp(self):
        text = "One of them is out."
        line = dict(who="narrator", text=text, w=words_in(text))
        self.piece = piece(dict(line=line, before=[]), 0, len(line["w"]))

    def test_the_key_of_a_take_stays_the_same(self):
        meaning = "with another key every line that was ever spoken is spoken again"
        self.assertEqual(take_key(self.piece), "ce2f4cad791d9aec9113", meaning)

    def test_the_key_of_a_verdict_stays_the_same(self):
        meaning = "with another key every take that was ever spoken is checked again"
        self.assertEqual(verdict_key(self.piece), "ebf6905eff98e5571755", meaning)
