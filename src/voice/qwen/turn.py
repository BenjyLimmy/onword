"""One speech program at a time: two would not fit into memory."""

import atexit
import fcntl
import json
import os
import sys
import time

from machine import add_time, pressure

# a job gives way to every one that comes later and is shorter by more than their distance in time
PATIENCE_S = 20  # a line
CRITICAL = 4
LONGEST_PRESSURE_S = 600
REPLACED = 4  # exit code


def _pid_of(ticket):
    return int(ticket.name.split("-")[1])


class Turn:
    """A file lock that ends with the process, and tickets for the order.

    A ticket carries the time the job came, plus the patience for each line it still has to speak.
    So one changed line goes before a whole film, also between two batches of a film that is being
    spoken, and nothing that comes later than that goes before the film: it always gets its turn.

    In the ticket stands which film it is for: of two that wait for one film the newer goes on from
    the place of the older, which ends if it was only to speak (`kind` "voice"; a "make" has more
    to do)."""

    def __init__(
        self,
        lines,
        say,
        folder,
        film=None,
        kind="voice",
        patience=PATIENCE_S,
        pressure=pressure,
    ):
        self.lines = lines
        self.say = say
        self.patience = patience
        self.pressure = pressure
        self.waited = False
        self.queue = folder / "queue"
        self.queue.mkdir(parents=True, exist_ok=True)
        self.lock = open(folder / "lock", "w")
        self.ticket = None
        atexit.register(self._leave)
        born = time.time_ns()
        self.job = dict(film=film, kind=kind, born=born, waits=True)
        replaced = [
            other["came"]
            for other in self._others()
            if other["waits"] and other["kind"] == "voice"
        ]
        self.came = min([born, *replaced])
        self._write_ticket()
        self._wait()

    def due(self, lines):
        """So many lines are left: does another job go first now?"""
        self.lines = lines
        self._write_ticket()
        return self._before() > 0

    def give(self):
        """Lets them, with no model of ours in memory, and comes back."""
        fcntl.flock(self.lock, fcntl.LOCK_UN)
        self._wait()

    def _leave(self):
        if self.ticket:
            self.ticket.unlink(missing_ok=True)

    def _write_ticket(self):
        """The name says the order."""
        old = self.ticket
        due = self.came + self.lines * self.patience * 10**9
        self.ticket = self.queue / f"{due}-{os.getpid()}"
        self.ticket.write_text(json.dumps(dict(self.job, came=self.came)))
        if old and old != self.ticket:
            old.unlink(missing_ok=True)

    def _others(self):
        """The other jobs for this film that have a ticket."""
        if not self.job["film"]:
            return []
        out = []
        for ticket in self.queue.iterdir():
            if ticket == self.ticket:
                continue
            try:
                job = json.loads(ticket.read_text())
                os.kill(_pid_of(ticket), 0)
                if job["film"] == self.job["film"]:
                    out.append(job)
            except (OSError, ValueError, KeyError, TypeError):
                pass  # gone, or just being written
        return out

    def _before(self):
        """How many jobs go first. The tickets of programs that were killed are removed."""
        count = 0
        for ticket in self.queue.iterdir():
            if ticket.name >= self.ticket.name:
                continue
            try:
                os.kill(_pid_of(ticket), 0)
                count += 1
            except ProcessLookupError:
                ticket.unlink(missing_ok=True)
        return count

    def _is_replaced(self):
        if self.job["kind"] != "voice":
            return False
        return any(other["born"] > self.job["born"] for other in self._others())

    def _take_lock(self):
        try:
            fcntl.flock(self.lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return True
        except OSError:
            return False

    def _tell(self, count):
        if count == 1 and self._others():
            self.say("  this film is being spoken already, waiting for that")
        else:
            films = "films are" if count > 1 else "film is"
            self.say(f"  {count} other {films} being spoken first, waiting")

    def _wait(self):
        start = time.time()
        self.job["waits"] = True
        self._write_ticket()
        told = None
        while True:
            if self._is_replaced():
                self.say(
                    "  a newer job for this film waits now "
                    "and has taken this place in the queue: this one ends"
                )
                sys.exit(REPLACED)
            count = self._before()
            if not count:
                if self._take_lock():
                    break
                count = 1
            if count != told:
                self._tell(count)
                told = count
            time.sleep(0.3)
        self.job["waits"] = False
        self._write_ticket()
        self.waited = bool(told)
        if told:
            add_time("waited", time.time() - start)
        self._wait_for_memory()

    def _wait_for_memory(self):
        start = time.time()
        while self.pressure() >= CRITICAL:
            if time.time() - start > LONGEST_PRESSURE_S:
                sys.exit(
                    "memory pressure stayed critical for 10 minutes, nothing was loaded"
                )
            time.sleep(3)
