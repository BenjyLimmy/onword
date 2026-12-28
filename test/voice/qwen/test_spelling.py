"""How words are said that are no plain English, and which of them an author is told of."""

import re
import unittest

from settings import HERE
from spelling import unknown_words
from support import WordTest, words_in
from word_lists import LEXICON


def _unknown_in(text):
    return [unknown["word"] for unknown in unknown_words([dict(w=words_in(text))])]


class Spelling(WordTest):
    def test_a_word_of_the_lexicon_is_said_as_that_spells_it(self):
        self.assert_said({"OOM": "oh oh em", "gibibyte": "gibby byte"})

    def test_a_word_with_a_capital_inside_is_cut_there(self):
        self.assert_said({"HTTPServer": "HTTP Server", "OOMKilled": "oh oh em killed"})

    def test_a_film_may_have_a_word_said_otherwise(self):
        terms = LEXICON | {"100m": dict(say="one hundred metres")}
        self.assertEqual(words_in("100m", terms)[0].said, "one hundred metres")

    def test_a_listed_word_without_a_spelling_is_said_as_it_is_written(self):
        said = [(word.said, word.kind) for word in words_in("API copies")]
        self.assertEqual(said, [("API", "caps"), ("copies", "common")])


class ListedWords(WordTest):
    """A listed word is always cut out and heard alone; a strict one, which a viewer once heard said
    wrong, must be right at the first look."""

    def assert_words(self, text, *, listed, strict):
        words = words_in(text)
        self.assertEqual([word.shown for word in words if word.listed], listed)
        self.assertEqual([word.shown for word in words if word.strict], strict)

    def test_a_word_is_listed_in_its_plural_and_as_an_owner_too(self):
        self.assert_words(
            "Three copies. An API, APIs, the API's pod and a copy.",
            listed=["copies.", "API,", "APIs,", "API's"],
            strict=["copies.", "API,", "APIs,", "API's"],
        )

    def test_a_word_is_listed_when_one_of_its_parts_is(self):
        self.assert_words("kubectl and kube-proxy", listed=["kubectl", "kube-proxy"], strict=[])


class OtherSpellings(unittest.TestCase):
    def others(self, text, terms=LEXICON):
        return {word.core: word.others for word in words_in(text, terms) if word.others}

    def test_letters_may_be_written_with_spaces_between_them(self):
        self.assertEqual(self.others("TLS and DNSs."), {"TLS": ["T L S"], "DNSs": ["D N Ss"]})

    def test_a_word_that_is_made_of_others_has_theirs(self):
        self.assertEqual(self.others("A values.yaml here."), {"values.yaml": ["values dot yammel"]})

    def test_a_word_that_has_only_these_is_heard_like_any_other(self):
        [word] = words_in("degraded")
        self.assertEqual([word.said, word.kind, word.listed], ["degraded", "common", False])


class UnknownWords(WordTest):
    def test_names_capitals_and_ids_that_no_list_knows_are_unknown(self):
        text = "Thirteen alphabetical names, Priya and TTL on 4e2, in a pod of OOMKilled."
        self.assertEqual(_unknown_in(text), ["Priya", "TTL", "4e2"])

    def test_an_amount_is_not_unknown(self):
        self.assertEqual(_unknown_in("Give it 100m and 512Mi, or 2Gi."), [])


class WordList(unittest.TestCase):
    """What lies in the repository was made from the word pieces of a model."""

    def setUp(self):
        self.words = (HERE / "common.txt").read_text().split()

    def test_it_holds_each_word_once_and_in_small_letters(self):
        self.assertEqual(len(self.words), len(set(self.words)))
        self.assertEqual([word for word in self.words if not re.fullmatch("[a-z']+", word)], [])

    def test_it_holds_no_name_of_a_person(self):
        people = {"john", "mary", "michael", "james", "jesus", "trump", "maria", "anna"}
        self.assertEqual(people & set(self.words), set())
