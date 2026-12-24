"""The words of a line: as written, as said, and how strictly each is checked."""

import difflib
import re
import sys

from quantities import CAPITALS, amount, digits, letters_and_digits, status
from settings import VOICES
from word_lists import LEXICON, SMALL, dictionary, is_common, proper_names

LONGEST_LINE = 450  # characters
STOPS = ".,:;?!"
ABOUT_CPU = re.compile(r"\b(CPUs?|cores?|millicores?)\b")
ABOUT_WEB = re.compile(r"\b(HTTPS?|status|codes?|redirects?)\b", re.IGNORECASE)


class LinesRefused(Exception):
    """Lines that cannot be spoken as they are written: [{ index, what, fix }]."""

    def __init__(self, lines):
        super().__init__("; ".join(line["what"] for line in lines))
        self.lines = lines


class Word:
    """One word of the script.

    shown    as it is written                 said     as the voice says it
    core     shown without the signs around   text     said, with the stop after it
    kind     common, term or caps             unknown  why no list knows it, or None
    ipa      sounds from the lexicon          listed   the lexicon or the film has it
    strict   it must be right at first sight  alone    it may be cut out and heard alone
    unit_sounds, heard_as                     of a quantity: see quantities.amount
    want     the sounds it may have, once Sounds.want has told them
    """

    def __init__(self, shown, terms, say=None, about_cpu=False, about_web=False):
        self.shown = shown
        before, core, after = re.fullmatch(r"(\W*)(.*?)(\W*)", shown.replace("’", "'")).groups()
        if core and after.startswith("%"):
            core += "%"
            after = after[1:]
        if core and before.endswith("$"):
            core = "$" + core
        owner = "'s" if core.endswith("'s") else ""
        core = core.removesuffix("'s")
        self.core = core

        name = core.lower()
        term = terms.get(name)
        plural = ""
        if term is None and name.endswith("s") and name[:-1] in terms:
            name = name[:-1]
            term = terms[name]
            plural = "s"
        ending = " z" if plural or owner else ""
        self.ipa = [sounds + ending for sounds in (term or {}).get("ipa", [])]
        self.listed = term is not None
        self.strict = bool(term and term.get("strict"))
        self.unknown = None
        self.unit_sounds = []
        self.heard_as = None

        quantity = None if core in terms or name in terms else amount(core, about_cpu)
        if say is not None:
            self.kind = "term"
            said = say
        elif quantity:
            self.kind = "term"
            self.listed = True
            said, self.unit_sounds, self.heard_as = quantity
        elif term and term.keys() & {"say", "ipa"}:
            self.kind = "term"
            said = term.get("say", core[:-1] if plural else core) + plural
        else:
            said = self._read(terms, about_web)
        if self.listed:
            self.unknown = None

        self.said = said.strip() + owner
        stop = "".join(sign for sign in after if sign in STOPS) or ("," if "—" in after else "")
        self.text = self.said + stop if self.said else ""
        is_heavy = self.kind != "common" or (len(core) > 3 and core.lower() not in SMALL)
        self.alone = bool(self.said) and is_heavy

    def _read(self, terms, about_web):
        """How a word is said that has no spelling of its own in a list."""
        core = self.core
        if re.fullmatch(CAPITALS.pattern + "s?", core):
            self.kind = "caps"
            self.unknown = "letters"
            return core
        is_ordinal = re.fullmatch(r"\d+(st|nd|rd|th)", core.lower())
        if count := status(core, about_web) or digits(core) or (core if is_ordinal else None):
            self.kind = "common"
            return count
        if signs := letters_and_digits(core, terms):
            self.kind = "term"
            self.unknown = "letters and digits"
            return signs
        spaced = _spaced(core)
        parts = [Word(part, terms) for part in spaced.split()] if spaced.strip() != core else []
        said = " ".join(part.said for part in parts) if parts else core
        if all(is_common(part) or len(part) == 1 for part in said.split()):
            self.kind = "common"
        else:
            self.kind = "term"
            self.unknown = "guessed"
        self.listed |= any(part.listed for part in parts)
        self.strict |= any(part.strict for part in parts)
        return said


def _spaced(core):
    """web.shop "web dot shop", a/b "a slash b", kube-proxy "kube proxy", HTTPServer "HTTP Server"
    """
    said = re.sub(r"(?<=[a-z0-9])\.(?=[A-Za-z])", " dot ", core)
    said = re.sub(r"[/\\]", " slash ", said)
    said = re.sub(r"[_\-–=+@#*&]+", " ", said)
    return re.sub(r"(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z]{2})", " ", said)


def _without_stops(text):
    return re.sub(f"[{STOPS}]+", "", text)


def _paired(shown, said, terms, about):
    """The words of a line whose author spelled it for the voice, each with its part of that."""

    def letters(words):
        return [re.sub(r"\W", "", word).lower() for word in words]

    out = []
    matcher = difflib.SequenceMatcher(None, letters(shown), letters(said), autojunk=False)
    for tag, start, end, said_start, said_end in matcher.get_opcodes():
        if tag == "equal":
            out += [Word(word, terms, **about) for word in shown[start:end]]
            continue
        count = end - start
        for n in range(count):
            first = said_start + (said_end - said_start) * n // count
            last = said_start + (said_end - said_start) * (n + 1) // count
            word = Word(shown[start + n], terms, " ".join(said[first:last]))
            word.text = word.said
            word.said = _without_stops(word.said)
            word.alone = bool(word.said)
            out.append(word)
        if not count and out:
            more = " ".join(said[said_start:said_end])
            out[-1].text += " " + more
            out[-1].said += " " + _without_stops(more)
    return out


def words_of(line, terms):
    shown = line["text"].split()
    about = dict(
        about_cpu=bool(ABOUT_CPU.search(line["text"])),
        about_web=bool(ABOUT_WEB.search(line["text"])),
    )
    if line.get("say"):
        return _paired(shown, line["say"].split(), terms, about)
    return [Word(word, terms, **about) for word in shown]


def _refusal(words):
    """Why a line cannot be spoken, and what helps; None when it can."""
    if not any(word.said for word in words):
        return dict(what="there is nothing to say in this line", fix="write it in words")
    length = len(" ".join(word.text for word in words if word.text))
    if length > LONGEST_LINE:
        return dict(
            what=f"this line has {length} characters as it is spoken, "
            f"and the voice can hold {LONGEST_LINE}",
            fix="make two lines of it, each with its own say",
        )
    return None


def lines_of(job):
    """The lines of a job, each with its words as `w`. Raises LinesRefused."""
    terms = dict(LEXICON)
    for word, entry in job.get("terms", {}).items():
        terms[word.lower()] = {"say": entry} if isinstance(entry, str) else entry
    lines = []
    refused = []
    for index, line in enumerate(job["lines"]):
        if line["who"] not in VOICES:
            sys.exit(f"no voice {line['who']!r}, there are {', '.join(VOICES)}")
        words = words_of(line, terms)
        if why := _refusal(words):
            refused.append(dict(why, index=index))
        lines.append(dict(line, w=words))
    if refused:
        raise LinesRefused(refused)
    return lines


def unknown_words(lines):
    """Words that no list knows, and how they will be said."""
    out = {}
    for word in (word for line in lines for word in line["w"]):
        if not word.unknown or word.core in out:
            continue
        is_name = word.core.lower() in dictionary() or word.core in proper_names()
        if word.unknown == "guessed" and is_name:
            continue
        said = word.said.removesuffix("'s")
        say = " ".join(said) if word.kind == "caps" else said
        out[word.core] = dict(word=word.core, say=say, why=word.unknown)
    return list(out.values())
