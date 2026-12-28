"""What the voice tells about a line that is spoken."""

import unittest

from types import SimpleNamespace

from result import pitch_of, word_times
from settings import VOICES


class WordTimes(unittest.TestCase):
    def test_a_word_never_ends_before_it_begins(self):
        words = [["laptop,", 1.273, 1.743], ["too.", 1.83, 1.8247], ["This", 2.734, 2.934]]
        self.assertEqual(word_times(words, 5), [[1.273, 1.743], [1.83, 1.83], [2.734, 2.934]])

    def test_a_word_ends_with_the_sound(self):
        self.assertEqual(word_times([["more.", 1.2, 1.9]], 1.75), [[1.2, 1.75]])


class Pitch(unittest.TestCase):
    def test_of_several_takes_the_one_farthest_from_the_usual_voice_is_told(self):
        usual = VOICES["narrator"]["pitch_hz"]
        parts = [SimpleNamespace(verdict=dict(pitch=hertz)) for hertz in (usual + 1, usual - 20)]
        self.assertEqual(pitch_of("narrator", parts), [usual - 20, usual])

    def test_what_was_never_measured_is_not_told(self):
        self.assertIsNone(pitch_of("narrator", [SimpleNamespace(verdict={})]))
