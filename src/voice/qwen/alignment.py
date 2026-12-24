"""Where in a take each word is, and how sure an ear is of it.

An ear gives the probability of every symbol in every frame; symbol 0 is "nothing new"."""

from dataclasses import dataclass, field

import numpy as np

ENDINGS = set("b d f k m n p s z t v ɡ ŋ ʃ ʒ tʃ dʒ θ ð".split())
BEFORE_FIRST = 10  # frames that may belong to the first word
AFTER_LAST = 15
FRAME_S = 0.02
CLEAR = 0.6
SPECIAL_SYMBOLS = 4  # the first symbols of an ear are marks, not sounds
NOTHING = 1e-9


@dataclass
class Heard:
    """What an ear heard of one word."""

    index: int  # of the word
    first: int  # frame
    last: int
    variant: list  # the wanted symbols, of the accepted readings the likeliest
    sure: float = 1.0  # of the symbol it is least sure of
    least: str | None = None  # that symbol
    ending: float = 1.0  # how sure of the last one, when it is a consonant
    wrote: list = field(default_factory=list)  # what it wrote for the word
    extra: list = field(default_factory=list)  # clear symbols that nobody asked for


def _ids_of(symbol, ids, accepted):
    return [ids[other] for other in accepted.get(symbol, (symbol,)) if other in ids]


class _Graph:
    """All ways through the wanted symbols: a state for each symbol, one for the pause behind."""

    def __init__(self, probabilities, wanted, ids, accepted):
        self.probabilities = probabilities
        self.logs = np.log(probabilities + NOTHING)
        self.ids = ids
        self.accepted = accepted
        self.columns = {}
        self.emissions = [self.logs[:, 0]]
        self.owners = [(-1, 0, -1)]  # word, variant and symbol of a state; symbol -1: a pause
        self.before = [[0]]
        self.starts = {0}
        self.ends = [0]
        for word, variants in enumerate(wanted):
            ends = []
            for v, variant in enumerate(variants):
                ends += self._add(word, v, variant, wanted)
            self.ends = ends or self.ends

    def _add(self, word, v, variant, wanted):
        last = self.ends
        for i, symbol in enumerate(variant):
            state = len(self.emissions)
            if word == 0 and i == 0:
                self.starts.add(state)
            # the same symbol twice needs a pause between
            twice = [end for end in last if self._symbol(end, wanted) == symbol]
            self._state(
                self._emission(symbol),
                (word, v, i),
                [state, *(end for end in last if end not in twice)],
            )
            self._state(self.logs[:, 0], (word, v, -1), [state + 1, state])
            last = [state, state + 1]
        return last

    def _state(self, emission, owner, before):
        self.emissions.append(emission)
        self.owners.append(owner)
        self.before.append(before)

    def _symbol(self, state, wanted):
        word, v, i = self.owners[state]
        return wanted[word][v][i] if i >= 0 else None

    def _emission(self, symbol):
        """An accepted neighbour of a sound counts half."""
        if symbol not in self.columns:
            near = _ids_of(symbol, self.ids, self.accepted)
            likely = np.log(self.probabilities[:, near].sum(1) * 0.5 + NOTHING)
            self.columns[symbol] = np.maximum(self.logs[:, self.ids[symbol]], likely)
        return self.columns[symbol]


def _likeliest_path(graph):
    """Viterbi: for each frame (word, variant, symbol), symbol -1 between two."""
    states = len(graph.emissions)
    frames = len(graph.logs)
    emissions = np.stack(graph.emissions, 1)
    before = np.full((states, max(map(len, graph.before))), states)
    for state, some in enumerate(graph.before):
        before[state, : len(some)] = some
    scores = np.full(states + 1, -1e9)  # the last one stands for "no state"
    for state in graph.starts:
        scores[state] = emissions[0, state]
    came_from = np.zeros((frames, states), np.int32)
    every = np.arange(states)
    for t in range(1, frames):
        options = scores[before]
        best = options.argmax(1)
        came_from[t] = before[every, best]
        scores[:states] = options[every, best] + emissions[t]
    state = max(graph.ends, key=lambda end: scores[end])
    path = [state]
    for t in range(frames - 1, 0, -1):
        state = came_from[t, state]
        path.append(state)
    return np.array([graph.owners[state] for state in reversed(path)])


def listen(probabilities, wanted, ids, accepted):
    """wanted: for each word the accepted readings, each a list of symbols; accepted: for a symbol
    those that may be heard for it. Returns for each word what was heard, or None."""
    path = _likeliest_path(_Graph(probabilities, wanted, ids, accepted))
    symbols = {place: symbol for symbol, place in ids.items()}
    top = probabilities.argmax(1)
    height = probabilities.max(1)
    frames = len(top)

    def at_symbol(word, i):
        return np.flatnonzero((path[:, 0] == word) & (path[:, 2] == i))

    def certainty(symbol, places):
        near = _ids_of(symbol, ids, accepted)
        around = slice(max(0, places[0] - 1), places[-1] + 2)
        return float(probabilities[around][:, near].sum(1).max())

    def is_extra(t):
        if path[t, 2] >= 0 or top[t] <= SPECIAL_SYMBOLS or height[t] <= CLEAR:
            return False
        after = min(frames - 1, t + 1)
        previous = top[t - 1] if t else 0
        following = top[after] if path[after, 2] >= 0 else 0
        return top[t] not in (previous, following)

    out = []
    for word, variants in enumerate(wanted):
        places = np.flatnonzero((path[:, 0] == word) & (path[:, 2] >= 0))
        if len(places):
            variant = variants[path[places[0], 1]]
            out.append(Heard(word, int(places[0]), int(places[-1]), variant))
        else:
            out.append(None)
    real = [heard for heard in out if heard]
    for n, heard in enumerate(real):
        start = max(0, heard.first - BEFORE_FIRST)
        if n:
            start = (real[n - 1].last + heard.first) // 2 + 1
        end = min(frames - 1, heard.last + AFTER_LAST)
        if n + 1 < len(real):
            end = (heard.last + real[n + 1].first) // 2
        for i, symbol in enumerate(heard.variant):
            sure = certainty(symbol, at_symbol(heard.index, i))
            if sure < heard.sure:
                heard.sure = sure
                heard.least = symbol
        if heard.variant[-1] in ENDINGS:
            heard.ending = sure
        previous = 0
        for t in range(start, end + 1):
            if top[t] not in (previous, 0):
                heard.wrote.append(symbols[int(top[t])])
            previous = top[t]
        heard.extra = [symbols[int(top[t])] for t in range(start, end + 1) if is_extra(t)]
    return out
