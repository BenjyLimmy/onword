"""When a take is too fast or too slow."""

import unittest

from support import words_in
from tone import wrong_pace

USUAL_WORDS_PER_SECOND = 3.0


class Pace(unittest.TestCase):
    def assert_pace(self, text, *, right_s, too_long_s, too_short_s):
        words = words_in(text)
        wrong = [
            wrong_pace(words, seconds, USUAL_WORDS_PER_SECOND)
            for seconds in (right_s, too_long_s, too_short_s)
        ]
        self.assertEqual(wrong, [False, True, True])

    def test_a_line_must_be_near_the_usual_words_a_second(self):
        text = "One two three four five six seven eight."
        self.assert_pace(text, right_s=2.7, too_long_s=6, too_short_s=1.4)

    def test_a_dotted_name_counts_as_the_words_it_is_said_with(self):
        text = (
            "It asks CoreDNS for web.blog.svc.cluster.local and web.shop.svc.cluster.local first."
        )
        self.assert_pace(text, right_s=8, too_long_s=14, too_short_s=1.5)
