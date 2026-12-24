"""Everything spoken and every verdict, kept by content."""

import functools
import hashlib
import json
import os

from settings import CONFIG, HERE, SAMPLE_RATE, VOICES

ROWS = 8  # takes spoken together
PROMPT = 384  # prompt length all are padded to
CHECK = "8"  # raise when a rule of the checks changes: verdicts are then made again, takes are kept


def digest(*parts):
    text = json.dumps(parts, ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(text.encode()).hexdigest()[:20]


@functools.cache
def _reference_digest(who):
    return hashlib.sha256((HERE / VOICES[who]["reference"]).read_bytes()).hexdigest()


def take_key(piece):
    return digest(
        "take",
        CONFIG["speech_model"],
        _reference_digest(piece["who"]),
        VOICES[piece["who"]]["reference_text"],
        ROWS,
        PROMPT,
        piece["text"],
        piece["seed"],
    )


def verdict_key(piece):
    def told(words):
        return [[word.shown, word.said, word.ipa, word.kind] for word in words]

    voice = VOICES[piece["who"]]
    return digest(
        "verdict",
        CHECK,
        take_key(piece),
        piece["group"],
        told(piece["run"]),
        told(piece["w"]),
        voice["words_per_second"],
        voice["pitch_hz"],
    )


def line_key(parts):
    return digest("line", CHECK, [[part.verdict["key"], part.first, part.end] for part in parts])


def _write(file, write):
    """A file is there whole or not at all."""
    file.parent.mkdir(parents=True, exist_ok=True)
    unfinished = file.with_name(f".{os.getpid()}-{file.name}")
    write(unfinished)
    os.replace(unfinished, file)


def save_json(file, value):
    _write(file, lambda part: part.write_text(json.dumps(value, ensure_ascii=False)))


def touch(*files):
    """What is in use is not old: `onword clean` keeps it."""
    for file in files:
        os.utime(file)


def save_sound(file, samples):
    import soundfile

    _write(
        file,
        lambda part: soundfile.write(
            part, samples, SAMPLE_RATE, format="WAV", subtype="FLOAT"
        ),
    )


def read_sound(file):
    import soundfile

    return soundfile.read(file, dtype="float32")[0]


def sound_seconds(file):
    """Length of one of our own wavs, from its header."""
    with file.open("rb") as wav:
        head = wav.read(4096)
    size_at = head.index(b"data") + 4
    return int.from_bytes(head[size_at : size_at + 4], "little") / 4 / SAMPLE_RATE


class Store:
    """Each take and each verdict is a wav with a json beside it."""

    def __init__(self, folder):
        self.folder = folder

    def take(self, key):
        return self.folder / "takes" / key[:2] / f"{key}.wav"

    def verdict(self, key):
        return self.folder / "verdicts" / key[:2] / f"{key}.json"

    def has_take(self, piece):
        return self.take(take_key(piece)).exists()

    def read_verdict(self, piece):
        take = take_key(piece)
        key = verdict_key(piece)
        file = self.verdict(key)
        if not file.exists():
            return None
        verdict = json.loads(file.read_text())
        is_whole = file.with_suffix(".wav").exists() and self.take(take).exists()
        if not verdict["over"] and not is_whole:
            return None
        mids = {int(word): place for word, place in verdict.get("mids", {}).items()}
        return dict(verdict, key=key, take=take, mids=mids)
