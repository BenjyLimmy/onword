"""Whether what an ear wrote down is the word."""

import unittest

from matching import readable, same_word
from sounds import Sounds
from support import words_in


class MatchingTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sounds = Sounds()

    def words(self, text):
        """The words of a text, each with the sounds it may have."""
        words = words_in(text)
        for word, readings in zip(words, self.sounds.want(words)):
            word.want = readings
        return words


class Names(MatchingTest):
    """No list says how a name must sound, so its consonants and syllables count, not its vowels."""

    def is_readable(self, name, heard):
        [word] = self.words(name)
        return readable(word, heard.split())

    def test_a_name_may_have_other_vowels_than_its_spelling(self):
        for name, heard in [
            ("Eli", "iː l aɪ"),
            ("Ana", "æ n ɐ"),
            ("Priya", "p ɹ iː ɐ"),
            ("Amir", "ɐ m iː"),
            ("Ravi", "ɹ ɑː v i"),
            ("Lia", "l iː"),
        ]:
            with self.subTest(name):
                self.assertTrue(self.is_readable(name, heard))

    def test_a_name_may_have_one_syllable_more_or_less_but_not_two(self):
        self.assertTrue(self.is_readable("Priya", "p ɹ iː"))
        self.assertTrue(self.is_readable("Priya", "p ɹ iː ɪ ɐ"))
        self.assertFalse(self.is_readable("Priya", "p ɹ iː ɪ ɐ ə"))

    def test_a_name_must_have_the_consonants_of_its_spelling(self):
        for name, heard in [
            ("Lia", "n iː ɐ"),
            ("Priya", "p ɹ iː z ɐ t ə"),
            ("Ravi", "ɹ ɑː"),
        ]:
            with self.subTest(name):
                self.assertFalse(self.is_readable(name, heard))


class Amounts(MatchingTest):
    """An ear has many ways to write an amount. None of another amount may pass for it."""

    def assert_heard(self, amount, *, right, wrong):
        [word] = self.words(amount)
        for heard in right:
            with self.subTest(amount, heard=heard):
                self.assertTrue(same_word(word, heard, self.sounds))
        for heard in wrong:
            with self.subTest(amount, heard=heard):
                self.assertFalse(same_word(word, heard, self.sounds))

    def test_mebibytes_are_told_from_megabytes_and_from_another_count(self):
        self.assert_heard(
            "512Mi",
            right=[
                "512 mebibytes.",
                "512 mebi bites",
                "five hundred and twelve mebby bytes",
                "512 MebiBytes",
                "512 maybe bytes",
            ],
            wrong=["512 megabytes", "512 mebibits", "500 mebibytes", "mebibytes"],
        )

    def test_gibibytes_are_told_from_gigabytes_and_from_another_count(self):
        self.assert_heard(
            "2Gi",
            right=["2 gibibytes", "two gibby bites", "2 gibi bytes"],
            wrong=["2 gigabytes", "10 gibibytes"],
        )

    def test_millicores_are_told_from_whole_cores(self):
        self.assert_heard(
            "100m",
            right=["100 millicores.", "one hundred milli cores", "100 millie cores"],
            wrong=["100 millimeters", "100 cores"],
        )

    def test_a_status_code_must_be_heard_digit_by_digit(self):
        self.assert_heard(
            "401",
            right=["four o one", "Four oh one.", "401"],
            wrong=["four hundred one", "four o three"],
        )


class WordsCutOut(MatchingTest):
    """A word that was cut out of a take and heard alone brings some of its neighbour along."""

    def is_same(self, text, heard):
        word, following = self.words(text)
        return same_word(word, heard, self.sounds, loose=True, edge=True, following=following)

    def test_the_first_s_of_the_next_word_may_be_written_at_the_end(self):
        self.assertTrue(self.is_same("kubelet starts", "The Kubelets The Kubelets"))
        self.assertTrue(self.is_same("kubelet starts", "Kubelet"))
        self.assertFalse(self.is_same("kubelet starts", "Kubectls"))

    def test_an_s_that_the_next_word_does_not_begin_with_is_wrong(self):
        self.assertFalse(self.is_same("kubelet runs", "The Kubelets"))


class ShortForms(MatchingTest):
    """ "you're" and "you are" are the same words."""

    def is_same(self, written, heard):
        [word] = self.words(written)
        return same_word(word, heard, self.sounds)

    def test_a_short_form_may_be_said_in_full(self):
        for written, heard in [
            ("you're", "you are"),
            ("doesn't", "Does not."),
            ("won't", "will not"),
            ("can't", "cannot"),
            ("it's", "it has"),
            ("it's", "it is"),
        ]:
            with self.subTest(written):
                self.assertTrue(self.is_same(written, heard))

    def test_it_is_still_told_from_other_words(self):
        self.assertFalse(self.is_same("you're", "you were"))
        self.assertFalse(self.is_same("doesn't", "does"))
