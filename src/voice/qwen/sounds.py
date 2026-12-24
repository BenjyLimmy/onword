"""The sounds a word is made of."""

import logging
import re

import espeakng_loader
from phonemizer.backend import EspeakBackend
from phonemizer.backend.espeak.wrapper import EspeakWrapper
from phonemizer.separator import Separator

from contractions import long_forms
from quantities import CAPITALS
from sound_names import LETTER_NAMES, SHORT_W, W

BEFORE_T_OR_D = "s k p f t d ʃ tʃ dʒ b ɡ v z m n l ŋ".split()
BEFORE_TS = "s k p f n l".split()


def _spoken_shorter(variants):
    """A t or d between consonants falls away: "asked for" is said "ask for", "just the" "jus the".
    """
    if len(variants[0]) <= 3:
        return []
    *_, third, second, last = variants[0]
    if last in ("t", "d") and second in BEFORE_T_OR_D:
        dropped = [it[:-1] for it in variants]
        hardened = [it[:-1] + ["t"] for it in variants if it[-1] == "d"]
        without_k = [it[:-2] + it[-1:] for it in variants if it[-3:-1] == ["s", "k"]]
        return dropped + hardened + without_k
    if last in ("s", "z") and second in ("t", "d") and third in BEFORE_TS:
        return [it[:-2] + it[-1:] for it in variants]
    return []


def _spoken_with_short_w(variants):
    first = " ".join(variants[0])
    return [first.replace(W, short).split() for short in SHORT_W] if W in first else []


class Sounds:
    """What espeak says a text sounds like."""

    def __init__(self):
        logging.getLogger("phonemizer").setLevel(logging.ERROR)
        EspeakWrapper.set_library(espeakng_loader.get_library_path())
        EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
        self.espeak = EspeakBackend("en-us", with_stress=False, language_switch="remove-flags")
        self.separator = Separator(phone=" ", word=" | ", syllable="")
        self.known = {}

    def of_text(self, text):
        """[[sounds of a word], ...]"""
        if text not in self.known:
            self.known[text] = self._phonemize(text) if re.search(r"\w", text) else []
        return self.known[text]

    def _phonemize(self, text):
        said = self.espeak.phonemize([text], separator=self.separator, strip=True)[0]
        return [word.split() for word in said.split("|") if word.strip()]

    def of_word(self, word):
        """Capitals are read out: "API", "APIs"."""
        bare = re.sub(r"[^\w']", "", word)
        letters = bare.removesuffix("'s").removesuffix("s") if bare[:-1].isupper() else bare
        if CAPITALS.fullmatch(letters) or (len(letters) == 1 and letters.isupper()):
            sounds = [sound for letter in letters for sound in LETTER_NAMES[letter]]
            return sounds + (["z"] if letters != bare else [])
        return [sound for part in self.of_text(bare) for sound in part]

    def _by_itself(self, word):
        if word.said in ("A", "a"):
            return [["ɐ"], ["eɪ"]]
        parts = word.said.split()
        if word.unit_sounds:
            count = [sound for part in parts[:-2] for sound in self.of_word(part)]
            return [count + unit.split() for unit in word.unit_sounds]
        if word.ipa:
            return [sounds.split() for sounds in word.ipa]
        return [[sound for part in parts for sound in self.of_word(part)]]

    def _in_sentence(self, words):
        """For each word its sounds as the whole text has them, or None where that is not clear."""
        said = [word.said.split() for word in words]
        whole = self.of_text(" ".join(part for parts in said for part in parts))
        if sum(map(len, said)) != len(whole):
            return [None] * len(words)
        out = []
        start = 0
        for word, parts in zip(words, said):
            end = start + len(parts)
            has_own = word.ipa or word.unit_sounds or any(c.isupper() for c in word.said[1:])
            sounds = [sound for part in whole[start:end] for sound in part]
            out.append(None if has_own else sounds)
            start = end
        return out

    def want(self, words):
        """For each word of the script the accepted sound sequences: on its own, as in the sentence,
        from the lexicon, and of the words it is short for."""
        out = []
        for word, in_sentence in zip(words, self._in_sentence(words)):
            variants = self._by_itself(word)
            variants += _spoken_with_short_w(variants)
            if in_sentence and in_sentence not in variants:
                variants.append(in_sentence)
            if word.kind == "common":
                variants += _spoken_shorter(variants)
            variants += [
                [sound for part in form.split() for sound in self.of_word(part)]
                for form in long_forms(word.said)
            ]
            out.append(variants)
        return out
