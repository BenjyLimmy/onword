"""How pieces are joined to a line, and how sound is made smaller for the ears."""

import unittest

import numpy as np
from scipy.signal import resample_poly

from cutting import SILENCE, down, join, level
from settings import SAMPLE_RATE


def _tone(seconds):
    return (0.1 * np.sin(np.arange(int(seconds * SAMPLE_RATE)) * 0.06)).astype(np.float32)


def _quiet(seconds):
    return np.zeros(int(seconds * SAMPLE_RATE), np.float32)


class Joining(unittest.TestCase):
    def setUp(self):
        """Joins the first word of one take to the only word of another."""
        two_words = np.concatenate([_quiet(0.05), _tone(1), _quiet(0.4), _tone(1), _quiet(0.1)])
        one_word = np.concatenate([_quiet(0.05), _tone(0.5), _quiet(0.1)])
        between_the_two = int(1.25 * SAMPLE_RATE)
        audio, self.words = join(
            [
                (two_words, [["a.", 0.05, 1.05], ["b.", 1.45, 2.45]], 0, 1, {0: between_the_two}),
                (one_word, [["c.", 0.05, 0.55]], 0, 1, {}),
            ]
        )
        loud_s = np.flatnonzero(level(audio) > SILENCE) / SAMPLE_RATE
        gaps_s = np.diff(loud_s)
        self.pause_s = gaps_s.max()
        self.second_sound_at_s = loud_s[gaps_s.argmax() + 1]

    def test_between_two_pieces_there_is_a_breath(self):
        self.assertGreater(self.pause_s, 0.3)
        self.assertLess(self.pause_s, 0.45)

    def test_a_word_of_the_second_piece_is_where_its_sound_is(self):
        [_, (shown, start_s, _)] = self.words
        self.assertEqual(shown, "c.")
        self.assertAlmostEqual(start_s, self.second_sound_at_s, delta=0.03)


class SmallerSound(unittest.TestCase):
    def test_24_kHz_become_16_kHz_as_scipy_does_it(self):
        noise = np.random.default_rng(1).normal(0, 0.1, SAMPLE_RATE + 1).astype(np.float32)
        ours = down(noise)
        of_scipy = resample_poly(noise, 2, 3)
        self.assertEqual(len(ours), len(of_scipy))
        self.assertLess(np.abs(ours - of_scipy).max(), 1e-5)
