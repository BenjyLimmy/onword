"""Which questions a voice has to end with a rise."""

import re

from takes import sentences

# "So is it full?": what stands before the first word of a question
OPENERS = set("so and but then or now well oh okay ok yes no also still".split())
QUESTION_WORDS = set("who whom whose what which why how when where".split())
# "In which region does it run?"
PREPOSITIONS = set("in at on to from for of by with about after before until since under".split())
# "So when nothing fires, is all well?": this asks "is all well?", not when
WHEN = set("when where".split())
YES_OR_NO = set(
    "is are was were am do does did has have had can could will would shall should may might must"
    " isn't aren't wasn't weren't don't doesn't didn't hasn't haven't hadn't can't couldn't won't"
    " wouldn't shan't shouldn't mustn't".split()
)
# "It is full, isn't it?" and "It is full, right?" ask for a nod and may fall
NODS = set("right no yes ok okay correct true huh eh really".split())
NOD_WORDS = 3


def _clauses(words):
    """The words between two commas or colons, in small letters and without signs."""
    clauses = [[]]
    for word in words:
        clauses[-1].append(re.sub(r"^[^\w]+|[^\w]+$", "", word.replace("’", "'")).lower())
        if re.search(r"[,:;–—]\W*$", word):
            clauses.append([])
    return [clause for clause in ([it for it in some if it] for some in clauses) if clause]


def _without_openers(clause):
    start = 0
    while start < len(clause) - 1 and clause[start] in OPENERS:
        start += 1
    return clause[start:]


def _asks_with_a_word(clause):
    if clause[0] in PREPOSITIONS:
        clause = clause[1:]
    return bool(clause) and clause[0] in QUESTION_WORDS


def _asks_for_a_nod(clause):
    if len(clause) > NOD_WORDS:
        return False
    return clause[0] in NODS or (clause[0] in YES_OR_NO and len(clause) == 2)


def must_rise(words):
    """Whether these words, written as in the film, are a question whose end has to rise: one that
    expects yes or no, or that has no question word. A question with a question word falls, and so
    may the end of a choice, "a or b?", and of a statement that asks for a nod, "..., right?"."""
    if not re.search(r"\?\W*$", words[-1]):
        return False
    clauses = [_without_openers(clause) for clause in _clauses(words)]
    if not clauses or any("or" in clause for clause in clauses):
        return False
    if len(clauses) > 1 and _asks_for_a_nod(clauses[-1]):
        return False
    asks = [clause[0] in YES_OR_NO for clause in clauses]
    for i, clause in enumerate(clauses):
        if _asks_with_a_word(clause) and not (clause[0] in WHEN and any(asks[i + 1 :])):
            return False
    return any(asks) or not any(word in QUESTION_WORDS for clause in clauses for word in clause)


def rising_ends(words):
    """The sentences [(from, to)] among the words of a script that have to end with a rise."""
    return [
        (first, end)
        for first, end in sentences(words)
        if must_rise([word.shown for word in words[first:end]])
    ]
