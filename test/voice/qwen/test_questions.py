"""Which sentences have to end with a rise."""

import unittest

from questions import must_rise, rising_ends
from support import words_in


class QuestionsThatHaveToRise(unittest.TestCase):
    def assert_each(self, must, *questions):
        for question in questions:
            with self.subTest(question):
                self.assertEqual(must_rise(question.split()), must)

    def test_one_that_expects_yes_or_no(self):
        self.assert_each(
            True,
            "Is it broken now?",
            "So is node 2 dead?",
            "Can’t I write it once?",
            "It asks: is this still my 3?",
            "Does the network know who asked?",
            "So when nothing fires, is all well?",
        )

    def test_one_that_is_worded_like_a_statement_or_is_only_a_part_of_one(self):
        self.assert_each(
            True,
            "So web does everything right?",
            "And if a task must run again and again?",
            "And until then?",
            "The largest one?",
            "Although it is Synced?",
            'And "web"?',
        )

    def test_one_with_a_question_word_may_fall(self):
        self.assert_each(
            False,
            "Who started it?",
            "So what did the command do?",
            "In which region do they run?",
            "And if web crashes, what does kubectl show?",
            "The first check is: who is asking?",
            "And when the pod is deleted?",
            "And then what?",
        )

    def test_a_choice_and_a_statement_that_asks_for_a_nod_may_fall(self):
        self.assert_each(
            False,
            "Is it node 1 or node 2?",
            "So it is full, right?",
            "It is full, isn't it?",
        )

    def test_what_is_no_question_need_not_rise(self):
        self.assert_each(False, "So web does everything right.", "Is it?!x", "?")

    def test_in_a_line_only_its_questions_are_meant(self):
        words = words_in("Go on. Are the pods ready? And who is asking? Then it ends.")
        self.assertEqual(rising_ends(words), [(2, 6)])
