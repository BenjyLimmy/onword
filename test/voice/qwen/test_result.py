"""What the voice tells about a line that is spoken."""

import unittest

from result import word_times


class WordTimes(unittest.TestCase):
    def test_a_word_never_ends_before_it_begins(self):
        words = [["laptop,", 1.273, 1.743], ["too.", 1.83, 1.8247], ["This", 2.734, 2.934]]
        self.assertEqual(word_times(words, 5), [[1.273, 1.743], [1.83, 1.83], [2.734, 2.934]])

    def test_a_word_ends_with_the_sound(self):
        self.assertEqual(word_times([["more.", 1.2, 1.9]], 1.75), [[1.2, 1.75]])
