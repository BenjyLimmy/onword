"""What is spoken at once, and which takes make a line."""

from typing import NamedTuple

# The takes of the same words, asked for in these groups: of the first group with a right one the
# take nearest to the usual voice is used.
FIRST = (1,)
AGAIN = (2, 3)
REST = (4, 5, 6, 7, 8)
SHORT = 3  # so few words get a run-up


class Part(NamedTuple):
    """Words `first` to `end` of a take, as a part of a line; `faults` when no take was right."""

    verdict: dict | None
    first: int
    end: int
    faults: list
    takes: int


def ends_sentence(word):
    return word.text[-1:] in (".", "?", "!")


def sentences(words):
    """[(from, to)] of the sentences in some words."""
    out = []
    start = 0
    for i, word in enumerate(words):
        if ends_sentence(word):
            out.append((start, i + 1))
            start = i + 1
    if start == len(words):
        return out
    if out and not any(word.said for word in words[start:]):
        first, _ = out.pop()
        return [*out, (first, len(words))]
    return [*out, (start, len(words))]


def _run_up(before):
    """The last sentence of what comes before."""
    out = []
    for word in reversed(before):
        if out and ends_sentence(word):
            break
        out.insert(0, word)
    return out


def piece(script_line, a, b, seed=1, group=FIRST):
    """Words a to b of a line. Three words or fewer get the sentence before them as a run-up, cut
    away later; when that keeps failing they are spoken without it."""
    line = script_line["line"]
    before = script_line["before"]
    words = line["w"][a:b]
    needs_run = len(words) <= SHORT and seed < REST[0]
    run = _run_up(before + line["w"][:a]) if needs_run else []
    return dict(
        line=line,
        before=before,
        a=a,
        b=b,
        seed=seed,
        group=group,
        who=line["who"],
        run=run,
        w=words,
        text=" ".join(word.text for word in run + words if word.text),
    )


def right_sentences(faults, runs_on, spans):
    """Which sentences of a take can be kept: nothing wrong in them, and a pause on both sides."""
    bad = {word for word, _, _ in faults}
    if None in bad:
        return [False] * len(spans)
    runs_on = set(runs_on)
    return [
        not bad & set(range(first, end)) and not {first - 1, end - 1} & runs_on
        for first, end in spans
    ]


def solve(script_line, a, b, known, need):
    """The parts of takes that make words a to b of a line. What must be spoken or judged first
    goes into `need`.

    A line in one breath sounds best, so it is tried three times before it is put together from
    sentences. A first take that is right but far from the usual pitch competes with the next two.
    """
    all_words = script_line["line"]["w"]
    words = all_words[a:b]
    spans = sentences(words)
    is_one = len(spans) == 1
    if b - a < len(all_words):
        groups = (FIRST + AGAIN, REST)
    else:
        groups = (FIRST, AGAIN, REST) if is_one else (FIRST, AGAIN)
    tried = []
    for group in groups:
        asked = [piece(script_line, a, b, seed, group) for seed in group]
        verdicts = [known(take) for take in asked]
        missing = [take for take, verdict in zip(asked, verdicts) if verdict is None]
        if missing:
            need.extend(missing)
            return []
        tried += verdicts
        good = [(n, verdict) for n, verdict in enumerate(tried) if not verdict["faults"]]
        if good and not (group is FIRST and good[0][1].get("far")):
            n, best = min(good, key=lambda take: take[1].get("off", 0))
            return [Part(best, 0, len(words), [], n + 1)]
    if is_one:
        best = min(tried, key=_harm)
        return [Part(best, 0, len(words), _causes(tried, best), len(tried))]

    def by_itself(first, end):
        return solve(script_line, a + first, a + end, known, need) or [Part(None, 0, 0, [], 0)]

    return _joined(tried, spans, by_itself)


def _harm(verdict):
    return sum(1 if "pause" in why or "stop" in why else 3 for _, _, why in verdict["faults"])


def _joined(tried, spans, by_itself):
    """As many sentences as possible from one take; those that no take has right, by themselves."""
    takes = [
        (right_sentences(verdict["faults"], verdict.get("open", []), spans), verdict)
        for verdict in tried
    ]
    takes.sort(key=lambda take: (-sum(take[0]), take[1].get("off", 0)))
    out = []
    for i, (first, end) in enumerate(spans):
        verdict = next((verdict for right, verdict in takes if right[i]), None)
        if verdict is None:
            out += by_itself(first, end)
        elif out and out[-1].verdict is verdict and out[-1].end == first:
            out[-1] = out[-1]._replace(end=end)
        else:
            out.append(Part(verdict, first, end, [], len(tried)))
    return out


def _causes(tried, best):
    """What most takes stumble over is the cause, whatever the best one shows."""
    why = {}
    for verdict in [*tried, best]:
        for word, shown, reason in verdict["faults"]:
            why[word, shown] = reason
    times = {place: sum(place in _places(verdict) for verdict in tried) for place in why}
    causes = [place for place in why if times[place] * 2 > len(tried)] or _places(best)
    return [[shown, why[word, shown], times[word, shown]] for word, shown in causes]


def _places(verdict):
    return [(word, shown) for word, shown, _ in verdict["faults"]]
