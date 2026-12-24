"""Whether what was heard is the word."""

import re

from contractions import long_forms
from quantities import CAPITALS
from sound_names import rough

VOWEL = re.compile("[aeiouæɑɐəɛɜɪɔʊʌᵻɚʉɒ]")
WEAK_SOUNDS = "ɹjwʔh"
ALIKE = {"ɾ": "t", "d": "t", "z": "s", "ŋ": "n"}
MOST_WORDS = 8  # that one written word may be heard as


def _letters(text):
    return re.sub(r"[^a-z0-9]", "", text.lower())


def _written_words(text):
    """The words an ear wrote; letters read out, as in A.P.I., are one word."""
    joined = re.sub(r"(?<=\b[A-Za-z])\.(?=\W|[A-Za-z]\b|$)", "", text)
    words = [_letters(word) for word in re.sub(r"[-–]", " ", joined).split()]
    return [word for word in words if word]


def _same_letters(word, heard, following):
    goals = {_letters(form) for form in (word.said, word.core, *long_forms(word.said))}
    if following and re.match(r"s|z|c[eiy]", _letters(following.said)):
        goals |= {goal + "s" for goal in goals}
    for start in range(len(heard)):
        for end in range(start + 1, min(len(heard), start + MOST_WORDS) + 1):
            written = "".join(heard[start:end])
            if written in goals:
                return True
            if word.heard_as and re.fullmatch(word.heard_as, written):
                return True
    return False


def _with_neighbours_letter(word, text):
    """Letters read out, and one of a neighbour: "OOM killed" is cut to "OOMK"."""
    if not CAPITALS.fullmatch(word.core):
        return False
    return any(
        re.fullmatch(r"[A-Z]{3,}", written)
        and word.core in written
        and len(written) <= len(word.core) + 1
        for written in re.findall(r"\w+", text.replace("-", ""))
    )


def _soft(sounds):
    """ "node of" and "note of" are one sound in American speech; the two other ears have told d
    from t before."""
    return sounds[:-1] + "t" if sounds.endswith("d") else sounds


def _same_sounds(word, heard, sounds, loose, edge):
    if word.kind == "caps" or re.search(r"\b[A-Z]\b", word.said):
        return False
    count = len(word.said.split())
    readings = [
        rough("".join("".join(sounds.of_word(written)) for written in heard[start : start + size]))
        for size in (range(2, count + 1) if word.unit_sounds else [count])
        for start in range(len(heard) - size + 1)
    ]
    wanted = {rough("".join(variant)) for variant in word.want}
    if loose:
        wanted = {_soft(variant) for variant in wanted}
        readings = [_soft(reading) for reading in readings]
    if edge:
        wanted |= {part for it in wanted if len(it) > 2 for part in (it[1:], it[:-1])}
    if any(reading in wanted for reading in readings):
        return True
    # the word itself must be in one piece: "cop is" is not "copies"
    longer = [variant for variant in wanted if len(variant) > 1]
    return loose and any(variant in reading for reading in readings for variant in longer)


def same_word(word, text, sounds, loose=False, edge=False, following=None):
    """Does a piece of writing hold this word: the same letters in a row, or as many words with the
    same sounds.

    loose      the word was cut out and brings a sound of its neighbour along: "loop in" is heard
               "looping"
    edge       both other ears had the word right: a first or last sound may blend with the
               neighbour
    following  the word behind it, whose first s the ear may write at the end of this one: "kubelet
               starts" is cut to "kubelets" """
    heard = _written_words(text)
    if _same_letters(word, heard, following):
        return True
    if loose and _with_neighbours_letter(word, text):
        return True
    return _same_sounds(word, heard, sounds, loose, edge)


def _skeleton(sounds):
    """The consonants of a word in one rough spelling, and how many vowels it has."""
    consonants = ["l" if sound == "əl" else sound for sound in sounds]
    consonants = [it for it in consonants if not VOWEL.match(it) and it not in WEAK_SOUNDS]
    vowels = sum(bool(VOWEL.match(sound)) for sound in sounds)
    return "".join(ALIKE.get(sound, sound) for sound in consonants), vowels


def readable(word, heard):
    """Nobody knows how a name no list holds must sound, and the guess of the dictionary program is
    no better than the voice's own: Eli, Priya, Amir and Ravi were refused in most takes for being
    said right. So the consonants and the number of syllables must be those of the spelling; the
    vowels may differ."""
    consonants, vowels = _skeleton(heard)
    return any(
        consonants == wanted and abs(vowels - count) <= 1
        for wanted, count in map(_skeleton, word.want)
    )
