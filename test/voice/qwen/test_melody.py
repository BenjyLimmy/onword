"""When the end of a question counts as rising. The curves are those of takes that were spoken: half
tones, 10 ms a step."""

import unittest

import numpy as np

from melody import LEAST_RISE, flat, pitch_curve, rise, rises
from settings import SAMPLE_RATE
from tone import RATE

USUAL_HZ = 246


def _steps(text):
    return np.array(text.split(), float)


# "So web does everything right?" three times
FALLS = _steps(
    "-1 -2 -2 -2 -2 -2 -2 -2 -2 -3 -3 -4 -4 -4 -5 -5 -7 -5 -5 -6 -6 -7 -7 -7 -7 -7 -7 -7 -7 -7 "
    "-7 -7 -7 -7 -7 -8 -8 -8 -8 -9 -9 -9 -9 -9 -9 -10 -10 -10 -10 -10"
)
GOES_UP_AND_FALLS = _steps(
    "1 1 1 1 1 0 4 2 2 1 1 1 1 1 0 0 0 0 0 0 -1 -1 -1 -1 -1 -2 -1 -1 0 0 0 1 1 1 2 3 4 4 4 4 4 "
    "4 3 1 0 -3 -5 -7 -9 -9"
)
RISES = _steps(
    "-1 -1 -1 -1 -1 -1 -1 -2 -3 1 0 -1 -1 -1 -1 -1 -1 -1 -1 -1 -1 -1 -2 -2 -2 -2 -2 -2 -2 -2 -2 "
    "-2 -2 -2 -2 -1 -1 0 1 1 2 3 4 5 5 6 7 7 7 6"
)
# "So the cluster gets a third node?": the smallest rise that was let through
RISES_A_LITTLE = _steps(
    "1 1 1 1 1 2 2 3 3 2 1 1 1 1 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 2 3 3 3 3 3 3 4 4 4 4 5 5 5 5 "
    "4 3 3 3"
)


def _glide(*hertz, seconds=0.5, rate=RATE):
    """A tone that goes from one pitch to the next, evenly in half tones."""
    count = int(seconds * rate)
    at = np.linspace(0, len(hertz) - 1, count)
    pitch = np.exp(np.interp(at, range(len(hertz)), np.log(hertz)))
    return 0.3 * np.sin(2 * np.pi * np.cumsum(pitch) / rate)


class TheEndOfAQuestion(unittest.TestCase):
    def test_a_fall_is_no_rise(self):
        self.assertEqual(rise(FALLS), 0)
        self.assertEqual(rise(GOES_UP_AND_FALLS), 0)

    def test_a_rise_is_measured_from_the_lowest_point_before_it(self):
        self.assertAlmostEqual(rise(RISES), 8.5, delta=0.5)

    def test_a_small_rise_is_enough(self):
        self.assertGreaterEqual(rise(RISES_A_LITTLE), LEAST_RISE)

    def test_a_small_turn_upwards_after_a_deep_fall_is_none(self):
        turned = np.concatenate([GOES_UP_AND_FALLS, np.full(8, -6)])
        self.assertEqual(rise(turned), 0)

    def test_with_too_little_voice_nothing_is_said(self):
        self.assertIsNone(rise(RISES[-10:]))


class PitchOfSound(unittest.TestCase):
    def test_a_glide_is_followed(self):
        steps = pitch_curve(_glide(200, 300), USUAL_HZ)
        self.assertAlmostEqual(steps[-1] - steps[0], 7, delta=1)

    def test_silence_has_none(self):
        self.assertEqual(len(pitch_curve(np.zeros(RATE), USUAL_HZ)), 0)


class QuestionsInATake(unittest.TestCase):
    def test_each_is_measured_by_itself_and_to_the_end_of_its_sound(self):
        falling = _glide(260, 180, rate=SAMPLE_RATE)
        rising = _glide(200, 200, 320, rate=SAMPLE_RATE)
        words = [["So?", 0, 0.4], ["Is", 0.5, 0.7], ["it?", 0.7, 0.8]]
        audio = np.concatenate([falling, rising])
        found = rises([(0, 1), (1, 3)], audio, words, {0: len(falling)}, USUAL_HZ)
        self.assertEqual([it[:2] for it in found], [[0, 1], [1, 3]])
        self.assertEqual(flat(found), [(0, 1)])

    def test_flat_is_what_was_measured_and_is_under_the_limit(self):
        found = [[0, 2, 0.4], [2, 5, 7.0], [5, 6, None], [6, 9, 1.9]]
        self.assertEqual(flat(found), [(0, 2), (6, 9)])
        self.assertEqual(flat(found, 2, 6), [])
