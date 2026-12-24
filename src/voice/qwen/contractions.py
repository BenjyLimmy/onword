"""Short forms and the words they stand for: whoever says "you are" for "you're" said it right."""

import re

ENDINGS = {
    "n't": ["not"],
    "'re": ["are"],
    "'ve": ["have"],
    "'ll": ["will"],
    "'m": ["am"],
    "'d": ["had", "would"],
    "'s": ["is", "has"],
}
WHOLE = {
    "can't": ["cannot", "can not"],
    "won't": ["will not"],
    "shan't": ["shall not"],
    "let's": ["let us"],
}
# behind any other word an 's tells whose something is
BEFORE_S = set("he how it she that there what when where who".split())


def long_forms(said):
    """What a short form stands for; nothing for any other word."""
    word = said.lower().replace("’", "'")
    if word in WHOLE:
        return WHOLE[word]
    found = re.fullmatch(r"([a-z]+?)(n't|'re|'ve|'ll|'m|'d|'s)", word)
    if not found or (found[2] == "'s" and found[1] not in BEFORE_S):
        return []
    return [f"{found[1]} {rest}" for rest in ENDINGS[found[2]]]
