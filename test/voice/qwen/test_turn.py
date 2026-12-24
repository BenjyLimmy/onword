"""Who speaks next when several films want the voice."""

import itertools
import json
import os
import pathlib
import subprocess
import sys
import time
import unittest

from settings import HERE as VOICE
from support import temp_folder
from turn import PATIENCE_S, REPLACED

JOB = pathlib.Path(__file__).with_name("queue_job.py")
FIRST_CAME_S = 1_800_000_000
LONGEST_WAIT_S = 120


def _until(is_true, what):
    end = time.monotonic() + LONGEST_WAIT_S
    while not is_true():
        if time.monotonic() > end:
            raise AssertionError(f"waited {LONGEST_WAIT_S} s in vain until {what}")
        time.sleep(0.01)


class QueueTest(unittest.TestCase):
    """Each job is a process of its own, and all of them write into one diary, in the order in which
    things happen."""

    def setUp(self):
        self.folder = temp_folder(self)
        self.diary = self.folder / "diary"
        self.diary.touch()
        self.jobs = {}

    def start(self, name, *, lines=1, film=None, kind="voice", came_s=None, held=False):
        """Starts a job, and returns when it speaks or waits. It came `came_s` seconds after the
        first one, or one second after the job before it. A held one speaks until it is let go."""
        if came_s is None:
            came_s = len(self.jobs)
        job = dict(
            name=name,
            lines=lines,
            film=film,
            kind=kind,
            came_s=FIRST_CAME_S + came_s,
            folder=str(self.folder),
        )
        with self.diary.open("a") as diary:
            process = subprocess.Popen(
                [sys.executable, JOB, json.dumps(job)],
                env=os.environ | {"PYTHONPATH": str(VOICE)},
                stdin=subprocess.PIPE if held else subprocess.DEVNULL,
                stdout=diary,
            )
        self.jobs[name] = process
        self.addCleanup(self._stop, process)
        _until(lambda: self.told(name) or process.poll(), f"{name} speaks or waits")

    def _stop(self, process):
        process.kill()
        process.wait()
        if process.stdin:
            process.stdin.close()

    def let_go(self, name):
        self.jobs[name].stdin.close()

    def exit_code(self, name):
        return self.jobs[name].wait(LONGEST_WAIT_S)

    def entries(self):
        """[(job, what it told), ...]"""
        whole_lines = self.diary.read_text().split("\n")[:-1]
        return [tuple(line.split(" ", 1)) for line in whole_lines]

    def told(self, name):
        return [what for job, what in self.entries() if job == name]

    def let_all_end(self):
        """Returns the jobs in the order in which they spoke."""
        for process in self.jobs.values():
            if process.stdin and not process.stdin.closed:
                process.stdin.close()
        for name in self.jobs:
            self.exit_code(name)
        spoken = [(job, what) for job, what in self.entries() if what in ("speaks", "stops")]
        speakers = [job for job, what in spoken if what == "speaks"]
        one_by_one = [(job, what) for job in speakers for what in ("speaks", "stops")]
        self.assertEqual(spoken, one_by_one, "one speaks while another does")
        self.assertEqual(os.listdir(self.folder / "queue"), [], "tickets are left")
        return "".join(job for job, _ in itertools.groupby(speakers))


class Order(QueueTest):
    def test_jobs_of_one_size_speak_in_the_order_they_came(self):
        self.start("a", held=True)
        self.start("b")
        self.start("c")
        self.assertEqual(self.let_all_end(), "abc")

    def test_a_short_job_goes_first_also_between_two_lines_of_a_film_that_speaks(self):
        self.start("a", lines=6, held=True)
        self.start("b", lines=5)
        self.start("c", lines=1)
        self.assertEqual(self.let_all_end(), "acab")

    def test_a_film_lets_a_shorter_job_go_first_while_it_has_patience(self):
        self.start("a", held=True)
        self.start("b", lines=4, came_s=0)
        self.start("c", lines=1, came_s=3 * PATIENCE_S - 1)
        self.assertEqual(self.let_all_end(), "acb")

    def test_a_film_that_waited_longer_than_its_patience_is_not_put_off_again(self):
        self.start("a", held=True)
        self.start("b", lines=4, came_s=0)
        self.start("c", lines=1, came_s=3 * PATIENCE_S + 1)
        self.assertEqual(self.let_all_end(), "abc")


class Messages(QueueTest):
    def test_a_job_that_waits_is_told_how_many_films_go_first(self):
        self.start("a", held=True)
        self.start("b", held=True)
        self.start("c")
        two = "2 other films are being spoken first, waiting"
        one = "1 other film is being spoken first, waiting"
        self.assertEqual(self.told("b"), [one])
        self.assertEqual(self.told("c"), [two])
        self.let_go("a")
        _until(lambda: len(self.told("c")) > 1, "c is told that a has ended")
        self.assertEqual(self.told("c"), [two, one])


class OneFilmTwice(QueueTest):
    def exit_codes(self):
        return {name: self.exit_code(name) for name in self.jobs}

    def test_a_newer_job_takes_the_place_of_the_one_that_waits_for_the_same_film(self):
        self.start("a", film="x", held=True)
        self.start("b", film="y")
        self.start("c", film="z")
        self.start("d", film="y")
        self.assertEqual(self.exit_code("b"), REPLACED)
        self.assertEqual(self.let_all_end(), "adc")
        self.assertEqual(self.exit_codes(), {"a": 0, "b": REPLACED, "c": 0, "d": 0})

    def test_a_job_that_makes_the_film_keeps_its_place(self):
        self.start("a", film="x", held=True)
        self.start("b", film="y", kind="make")
        self.start("c", film="z")
        self.start("d", film="y")
        self.assertEqual(self.let_all_end(), "abcd")
        self.assertEqual(self.exit_codes(), {"a": 0, "b": 0, "c": 0, "d": 0})

    def test_a_job_that_speaks_already_is_left_alone(self):
        self.start("a", film="x", held=True)
        self.start("b", film="y")
        self.start("c", film="x")
        self.assertEqual(self.let_all_end(), "abc")
        self.assertEqual(self.exit_codes(), {"a": 0, "b": 0, "c": 0})


class Tickets(QueueTest):
    def test_a_ticket_that_names_no_film_is_waited_for_until_its_program_ends(self):
        other = subprocess.Popen(["cat"], stdin=subprocess.PIPE)
        self.addCleanup(self._stop, other)
        queue = self.folder / "queue"
        queue.mkdir()
        (queue / f"{FIRST_CAME_S * 10**9}-{other.pid}").touch()

        self.start("a", film="x")
        self.assertEqual(self.told("a"), ["1 other film is being spoken first, waiting"])
        other.stdin.close()
        other.wait()
        self.assertEqual(self.let_all_end(), "a")
        self.assertEqual(self.exit_code("a"), 0)
