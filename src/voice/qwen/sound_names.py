"""The symbols of speech sounds, and which may stand for another."""

LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
LETTER_SOUNDS = """
    eɪ|b iː|s iː|d iː|iː|ɛ f|dʒ iː|eɪ tʃ|aɪ|dʒ eɪ|k eɪ|ɛ l|ɛ m|ɛ n|oʊ|p iː|k j uː|ɑːɹ|ɛ s|t iː|
    j uː|v iː|d ʌ b əl j uː|ɛ k s|w aɪ|z iː
    """
LETTER_NAMES = {
    letter: sounds.split() for letter, sounds in zip(LETTERS, LETTER_SOUNDS.split("|"))
}
W = "d ʌ b əl j uː"
SHORT_W = ("d ʌ b l j uː", "d ʌ b j uː", "d ʌ b əl j ə", "d ʌ b j ə")

_NEAR = {
    "ɐ": "ə ʌ a",
    "ə": "ɐ ʌ ɪ ᵻ ɚ ʊ",
    "ʌ": "ə ɐ a",
    "ɪ": "ᵻ i ə",
    "ᵻ": "ɪ ə i iː ɛ",
    "i": "iː ɪ",
    "iː": "i",
    "ɑː": "ɔ ɔː ɑ ɒ a",
    "ɔː": "ɔ ɑː oː oʊ ɔːɹ oːɹ",
    "ɔ": "ɑː ɔː ɑ ɒ oʊ",
    "t": "ɾ d ʔ",
    "d": "ɾ",
    "ɾ": "t d",
    "uː": "u ʉ ʊ",
    "ʊ": "uː u ə",
    "oʊ": "o oː",
    "əl": "l",
    "l": "əl",
    "ɚ": "ɜː ɹ",
    "ɜː": "ɚ",
    "ɛɹ": "ɛ eɪ ɜː ɚ",
    "iə": "iː i ɪ ɪɹ",
    "s": "z",
    "ɔːɹ": "ɔː oːɹ ʊɹ",
    "ɑːɹ": "ɑː",
    "ɪɹ": "ɪ iː i",
    "iːɹ": "ɪ iː i",
    "ʊɹ": "ɔːɹ ʊ ɚ",
    "aɪɚ": "aɪ",
    "ɔɪ": "oɪ",
    "z": "s",
    "ŋ": "n",
}
# what may be heard for a wanted sound without it being a mistake
ACCEPTED = {sound: set(near.split()) | {sound} for sound, near in _NEAR.items()}

_ROUGH = (
    ("ː", ""),
    ("ɾ", "t"),
    ("ᵻ", "ɪ"),
    ("ɐ", "ə"),
    ("ʌ", "ə"),
    ("ɔ", "ɑ"),
    ("ɚ", "əɹ"),
    ("ɜ", "əɹ"),
    ("oʊ", "o"),
    ("əl", "l"),
    ("i", "ɪ"),
    (" ", ""),
)


def rough(sounds):
    """Sounds in one rough spelling, to compare two readings of a text."""
    for exact, simple in _ROUGH:
        sounds = sounds.replace(exact, simple)
    return sounds
