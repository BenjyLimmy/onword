"""The film a job is of, which may change while the job waits."""

import json
import pathlib
import subprocess
import tempfile
import time


def is_outdated(job):
    """The film file was written after its lines were read."""
    if not job.get("film") or not job.get("again"):
        return False
    try:
        return pathlib.Path(job["film"]).stat().st_mtime > job.get("since", 0)
    except OSError:
        return False


def read_again(job):
    """The job of the film as it is now, or None, told, when it cannot be read at this moment."""
    since = time.time()
    with tempfile.TemporaryDirectory() as folder:
        file = pathlib.Path(folder) / "lines.json"
        reader = subprocess.run([*job["again"], str(file)], capture_output=True, text=True)
        if reader.returncode or not file.exists():
            why = (reader.stderr or reader.stdout).strip().split("\n")[-1]
            print(
                "  the film file has changed, and cannot be read now, "
                f"so the lines are spoken as they were: {why}",
                flush=True,
            )
            job["since"] = since
            return None
        return {**job, "terms": {}, **json.loads(file.read_text()), "since": since}
