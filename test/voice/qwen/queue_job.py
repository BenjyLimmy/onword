"""A job for test_turn.py that takes its turn in the queue and only pretends to speak.

It prints when it waits and when it speaks, and stays at its first line until its input is
closed."""

import json
import pathlib
import sys
import time

from turn import Turn

job = json.loads(sys.argv[1])
real_sleep = time.sleep


def time_it_came():
    return job["came_s"] * 10**9


def sleep_shorter(seconds):
    real_sleep(seconds / 10)


def tell(what):
    print(job["name"], what.strip(), flush=True)


# the order in the queue follows from the times the test gives, not from the load of the machine
time.time_ns = time_it_came
time.sleep = sleep_shorter
turn = Turn(
    job["lines"],
    tell,
    pathlib.Path(job["folder"]),
    film=job["film"],
    kind=job["kind"],
    pressure=lambda: 1,
)
for left in range(job["lines"], 0, -1):
    if turn.due(left):
        turn.give()
    tell("speaks")
    sys.stdin.read()
    tell("stops")
