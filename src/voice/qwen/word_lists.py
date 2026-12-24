"""Which words are ordinary, and how special ones are said."""

import functools
import json
import pathlib
import re

from settings import HERE

DICTIONARY = pathlib.Path("/usr/share/dict/words")
PROPER_NAMES = pathlib.Path("/usr/share/dict/propernames")

LEXICON = {
    word: entry
    for word, entry in json.loads((HERE / "lexicon.json").read_text()).items()
    if word != "//"
}
COMMON = set((HERE / "common.txt").read_text().split()) | set(
    """
    eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen
    thirty forty fifty sixty seventy eighty ninety
    held began paid heard women feet shelves database databases
    """.split()
)
# the short names of the examples; any other name is listened to more strictly
COMMON |= {"ann", "bob", "cho", "dan", "hal", "lou"}
# words that carry little and are said weakly
SMALL = set(
    """
    a an and are as at be been but by can did do does for from had has have he her here his how
    i if in into is it its just let me more most my no nor not now of off on once one only or our
    out over own she so some such than that the their them then there these they this those through
    to too up us very was we were what when where which while who why will with would yes yet you
    your it's that's there's let's don't
    """.split()
)


def _words_in(file):
    return file.read_text().split() if file.exists() else []


@functools.cache
def dictionary():
    """The words of the English list that macOS brings, names left out."""
    return {word for word in _words_in(DICTIONARY) if word.islower()}


@functools.cache
def proper_names():
    return set(_words_in(PROPER_NAMES))


def is_common(word):
    """A word English readers know. One with a capital may be a name that is spelled like it
    (Amir), so there only the short list counts."""
    may_look_up = word.islower()
    word = word.lower().replace("’", "'")
    stems = (
        word,
        word.removesuffix("'s"),
        word.removesuffix("s"),
        word.removesuffix("es"),
        word.removesuffix("ed"),
        word.removesuffix("d"),
        word.removesuffix("ing"),
        word.removesuffix("ing") + "e",
        re.sub("ie(s|d)$", "y", word),
        re.sub("(er|est)$", "", word),
        re.sub("(r|st)$", "", word),
    )
    return any(stem in COMMON or (may_look_up and stem in dictionary()) for stem in stems)
