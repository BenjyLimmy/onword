"""How words are said that are no plain English, and which of them an author is told of."""

import re
import unittest

from settings import HERE
from spelling import lines_of, unknown_words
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


def _spoken(text, terms):
    """What the voice is given for a line of a film with these terms."""
    job = dict(lines=[dict(who="narrator", text=text)], terms=terms)
    return " ".join(word.text for word in lines_of(job)[0]["w"] if word.text)


class WordsTogether(unittest.TestCase):
    """A term may name words together: then they are said so there, and nowhere else."""

    def test_only_these_words_in_this_order_are_said_so(self):
        terms = {"been read": "been red"}
        self.assertEqual(
            _spoken("You can read what has not been read. Has it been? Read it.", terms),
            "You can read what has not been red. Has it been? Read it.",
        )

    def test_they_keep_the_stop_after_them_and_small_and_capital_letters_are_one(self):
        self.assertEqual(_spoken("Been Read, it says.", {"been read": "been red"}), "Been red, it says.")

    def test_the_longest_is_taken_and_may_have_another_number_of_words(self):
        terms = {"to live": "to liv", "a place to live": "a home", "v 2": "version two point oh"}
        self.assertEqual(_spoken("It is a place to live.", terms), "It is a home.")
        self.assertEqual(_spoken("Take v 2 now.", terms), "Take version two point oh now.")

    def test_a_sign_between_words_can_be_said(self):
        self.assertEqual(_spoken("So 2 × 3 is 6.", {"2 × 3": "two times three"}), "So two times three is six.")

    def test_a_word_of_them_may_have_a_term_of_its_own(self):
        terms = {"read": "reed", "been read": "been red"}
        self.assertEqual(_spoken("To read what has been read.", terms), "To reed what has been red.")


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
