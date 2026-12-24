"""The lines of a film, and what of them the store holds."""

from spelling import lines_of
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
        for line in self.lines:
            count = len(need)
            parts = solve(line, 0, len(line["line"]["w"]), self._verdict, need)
            self.plans.append(parts if len(need) == count else None)
        self.need = list({verdict_key(piece): piece for piece in need}.values())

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
