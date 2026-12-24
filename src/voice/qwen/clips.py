"""The clip of a voice that is heard before a take: the take goes on in its way."""

import functools
import hashlib
from typing import NamedTuple

from settings import HERE, SAMPLE_RATE, VOICES
from takes import ASKING


class Clip(NamedTuple):
    file: str
    text: str
    seconds: float | None  # how much of the file; None: all


def clip_for(who, seed):
    """The takes of a question that has to rise follow the clip only up to its own question, so that
    a rising end is the last thing heard: measured on seven questions, 52 of 56 takes rise then, and
    39 of 56 after the whole clip. The narrator's questions rise as often after his whole clip."""
    voice = VOICES[who]
    if seed not in ASKING or "asking" not in voice:
        return Clip(voice["reference"], voice["reference_text"], None)
    asking = voice["asking"]
    return Clip(voice["reference"], asking["reference_text"], asking["seconds"])


@functools.cache
def _digest(file):
    return hashlib.sha256((HERE / file).read_bytes()).hexdigest()


def clip_key(clip):
    """What tells the clip apart, for the names of the takes that follow it."""
    key = [_digest(clip.file), clip.text]
    return key if clip.seconds is None else [*key, clip.seconds]


def read_clip(clip):
    import soundfile

    end = None if clip.seconds is None else round(clip.seconds * SAMPLE_RATE)
    return soundfile.read(HERE / clip.file, dtype="float32")[0][:end]
