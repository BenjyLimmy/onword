"""Which sounds a word may have."""

import unittest

from sounds import Sounds
from support import words_in


class WantedSounds(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sounds = Sounds()

    def readings(self, word):
        return [" ".join(reading) for reading in self.sounds.want(words_in(word))[0]]

    def test_capitals_are_wanted_letter_by_letter(self):
        self.assertEqual(self.readings("mTLS")[0], "ɛ m t iː ɛ l ɛ s")

    def test_a_word_may_also_have_the_sounds_the_voice_is_right_to_give_it(self):
        for word, by_the_book, by_the_voice in [
            ("TLS", "t iː ɛ l ɛ s", "t iː l ɛ s"),
            ("encrypts", "ɪ n k ɹ ɪ p t s", "ɪ ŋ k ɹ ɪ p s"),
        ]:
            with self.subTest(word):
                readings = self.readings(word)
                self.assertIn(by_the_book, readings)
                self.assertIn(by_the_voice, readings)

    def test_a_short_form_may_have_the_sounds_of_the_words_it_stands_for(self):
        [full] = [" ".join(self.sounds.of_word("you") + self.sounds.of_word("are"))]
        self.assertIn(full, self.readings("you're"))
