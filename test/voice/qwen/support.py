"""What the tests of the built-in voice share."""

import pathlib
import tempfile
import unittest

from spelling import words_of
from word_lists import LEXICON


def words_in(text, terms=LEXICON):
    return words_of(dict(text=text), terms)


def temp_folder(test):
    """A folder that is gone when the test has ended. Its path has a space in it, on purpose."""
    folder = tempfile.TemporaryDirectory(prefix="onword test ")
    test.addCleanup(folder.cleanup)
    return pathlib.Path(folder.name)


class WordTest(unittest.TestCase):
    def assert_said(self, said_by_word):
        for shown, said in said_by_word.items():
            with self.subTest(shown):
                [word] = words_in(shown)
                self.assertEqual(word.said, said)
