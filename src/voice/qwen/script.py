"""The lines of a film, and what of them the store holds."""

from spelling import lines_of, respelled
from store import verdict_key
from takes import solve


class Script:
    """lines   each with its words, and those of the line before it
    plans   for each line the parts of takes it is made of, or None while something is missing
    need    the pieces that must be spoken or judged next"""

    def __init__(self, job, store):
        self.store = store
        self._verdicts = {}
        self.read(job)
        self.renew()

    def read(self, job):
        """Takes the lines of a job. Raises LinesRefused."""
        lines = lines_of(job)
        before = [[], *(line["w"] for line in lines[:-1])]
        self.job = job
        self.lines = [dict(line=line, before=words) for line, words in zip(lines, before)]

    def renew(self):
        """Looks again at what the store holds."""
        self.plans = []
        need = []
        for i in range(len(self.lines)):
            self.plans.append(self._plan(i, need))
        self.need = list({verdict_key(piece): piece for piece in need}.values())

    def _plan(self, i, need):
        """The parts of line i, or None while something is missing. When a word of it is refused in
        every take, it is spelled as it was said right in other films, one spelling after the other.
        """
        while True:
            entry = self.lines[i]
            count = len(need)
            parts = solve(entry, 0, len(entry["line"]["w"]), self._verdict, need)
            if len(need) > count:
                return None
            refused = {shown for part in parts for shown, _, _ in part.faults}
            other = respelled(entry["line"], refused)
            if other is None:
                return parts
            self.lines[i] = dict(entry, line=other)

    def missing(self):
        return self.plans.count(None)

    def ready(self):
        return {i for i, parts in enumerate(self.plans) if parts is not None}

    def _verdict(self, piece):
        key = verdict_key(piece)
        if key not in self._verdicts:
            verdict = self.store.read_verdict(piece)
            if verdict is None:
                return None
            self._verdicts[key] = verdict
        return self._verdicts[key]
