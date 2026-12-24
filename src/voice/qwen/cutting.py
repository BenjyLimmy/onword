"""A take cut to its words, and pieces joined to a line."""

from typing import NamedTuple

import numpy as np

from settings import SAMPLE_RATE
from takes import ends_sentence

LEVEL = 0.075  # the loudness of speech all takes get, as a mean of squares under a root
SILENCE = 0.006
PAUSE_S = {".": 0.38, "?": 0.38, "!": 0.38, ":": 0.26}
LONGEST_STOP_S = 1.1
STOP_IN_PHRASE_S = 0.3
SHORTEST_PAUSE_S = 0.2


class Cut(NamedTuple):
    audio: np.ndarray
    words: list  # [[as written, from, to]]
    mids: dict  # after which word a sentence ends: where the quiet behind it is
    runs_on: list  # words that end a sentence without a pause
    faults: list


def _samples(seconds):
    return int(seconds * SAMPLE_RATE)


def level(audio, window=0.02):
    """How loud it is around each sample."""
    size = _samples(window)
    squares = np.pad(audio.astype(np.float64) ** 2, (size // 2 + 1, size - size // 2 - 1))
    sums = np.cumsum(squares)
    return np.sqrt(np.maximum(sums[size:] - sums[:-size], 0)[: len(audio)] / size + 1e-12)


def _speech_rms(audio, loudness):
    return np.sqrt(np.mean(audio[loudness > 0.1 * loudness.max()] ** 2))


def _silences(loudness, below, longest_ignored):
    """[(from, to)] in seconds."""
    edges = np.diff(np.r_[0, loudness < below, 0])
    return [
        (start / SAMPLE_RATE, end / SAMPLE_RATE)
        for start, end in zip(np.flatnonzero(edges == 1), np.flatnonzero(edges == -1))
        if end - start > longest_ignored * SAMPLE_RATE
    ]


def _fade_in(audio, size):
    audio[:size] *= np.linspace(0, 1, size)


def _fade_out(audio, size):
    audio[-size:] *= np.linspace(1, 0, size)


def _dip(audio, end, start):
    """Between a word's end and the start of the next: the quietest place, how quiet it is, and how
    long the quiet lasts."""
    loudness = level(audio)
    first = max(0, _samples(end - 0.15))
    between = loudness[first : max(first + 1, _samples(start + 0.06))]
    middle = first + int(np.argmin(between))
    left = right = middle
    while left > 0 and loudness[left - 1] < SILENCE:
        left -= 1
    while right < len(loudness) - 1 and loudness[right + 1] < SILENCE:
        right += 1
    return middle, float(loudness[middle]), (right - left) / SAMPLE_RATE


def _breathe(audio, words):
    """A sentence end inside a line gets at least a short pause, if the voice stopped there at all.
    Moves the times in `words`."""
    for k in range(len(words) - 2, -1, -1):
        wanted = PAUSE_S.get(words[k][0][-1])
        if not wanted:
            continue
        middle, quiet, seconds = _dip(audio, words[k][2], words[k + 1][1])
        more = _samples(wanted - seconds)
        if quiet > 0.003 or more <= 0:
            continue
        before = audio[:middle].copy()
        after = audio[middle:].copy()
        edge = min(120, len(before), len(after))
        before[-edge:] *= np.linspace(1, 0, edge)
        after[:edge] *= np.linspace(0, 1, edge)
        audio = np.concatenate([before, np.zeros(more, audio.dtype), after])
        words[k][2] = min(words[k][2], middle / SAMPLE_RATE)
        for word in words[k + 1 :]:
            word[1] = max(word[1], middle / SAMPLE_RATE) + more / SAMPLE_RATE
            word[2] += more / SAMPLE_RATE
    return audio


def _run_up_end(audio, last_of_run, first):
    """The quietest place between the last word of the run-up and the first of the piece."""
    _, start, end = last_of_run
    low = max(_samples(start), _samples(end - 0.1))
    high = max(_samples(first[1] + 0.02), low + 1)
    return low + int(np.argmin(level(audio, 0.06)[low:high]))


def _trim(audio, loudness, start, first_word):
    """From shortly before the first sound to shortly after the last, with soft edges."""
    loud = np.flatnonzero(loudness[start:] > SILENCE) + start
    first = max(start, min(loud[0], _samples(first_word)) - _samples(0.05))
    last = min(len(audio), loud[-1] + _samples(0.12))
    out = audio[first:last].copy()
    # a line keeps a little of its own level
    out /= (_speech_rms(out, level(out)) / LEVEL) ** 0.7
    _fade_in(out, _samples(0.012))
    _fade_out(out, _samples(0.05))
    return out, first / SAMPLE_RATE


def _stop_after(quiet, word, following):
    """The longest silence between the middles of two words, in seconds."""
    middle = (word[1] + word[2]) / 2
    next_middle = (following[1] + following[2]) / 2
    return max((b - a for a, b in quiet if middle < (a + b) / 2 < next_middle), default=0)


def _stop_fault(i, shown, stop):
    if stop > LONGEST_STOP_S:
        return [(i, shown, f"a stop of {stop:.1f} s after it")]
    if stop > STOP_IN_PHRASE_S and shown[-1] not in ".,:;?!—":
        return [(i, shown, f"a stop of {stop:.1f} s after it, in the middle of a phrase")]
    return []


def _edge_faults(audio, words):
    out = []
    seconds = len(audio) / SAMPLE_RATE
    first, start, _ = words[0]
    last, _, end = words[-1]
    if start > 0.4:
        out.append((0, first, f"{start:.1f} s of sound before it"))
    if seconds - end > 0.55:
        out.append((len(words) - 1, last, f"{seconds - end:.1f} s of sound after it"))
    if np.abs(audio).max() >= 0.97:
        out.append((None, None, "clipped"))
    return out


def cut(piece, audio, times):
    """The audio of a piece without its run-up, its words with their times in it, and what the cut
    shows to be wrong. times: [as written, from, to] for the words of the run-up and the piece."""
    faults = []
    audio = audio * LEVEL / _speech_rms(audio, level(audio))
    loudness = level(audio)
    run = len(piece["run"])
    words = times[run:]
    start = 0
    if run:
        start = _run_up_end(audio, times[run - 1], words[0])
        if loudness[max(0, start - 240) : start + 240].min() > 0.02:
            why = "runs on without a pause from the sentence before it"
            faults.append((0, words[0][0], why))
    if loudness[-_samples(0.04) :].max() > 0.08 * loudness.max():
        faults.append((len(words) - 1, words[-1][0], "the end is cut off"))

    audio, offset = _trim(audio, loudness, start, words[0][1])
    words = [[shown, max(0, a - offset), b - offset] for shown, a, b in words]
    audio = _breathe(audio, words)

    mids = {}
    runs_on = []
    quiet = _silences(level(audio), SILENCE, 0.13)
    for i, (word, following) in enumerate(zip(words, words[1:])):
        faults += _stop_fault(i, word[0], _stop_after(quiet, word, following))
        if not ends_sentence(piece["w"][i]):
            continue
        mids[i], _, seconds = _dip(audio, word[2], following[1])
        if seconds < SHORTEST_PAUSE_S:
            runs_on.append(i)
            faults.append((i, word[0], "runs on without a pause into the next sentence"))
    faults += _edge_faults(audio, words)
    return Cut(np.clip(audio, -0.97, 0.97), words, mids, runs_on, faults)


def join(parts):
    """One line out of pieces [(audio, words, first word, end, mids)]: each from the quiet before it
    to the quiet after it, with a breath between."""
    out = []
    words = []
    at = 0.0
    for n, (audio, all_words, first, end, mids) in enumerate(parts):
        start = mids.get(first - 1, 0)
        sound = audio[start : mids.get(end - 1, len(audio))]
        loud = np.flatnonzero(level(sound) > SILENCE)
        before = max(0, loud[0] - _samples(0.05))
        after = min(len(sound), loud[-1] + _samples(0.1))
        sound = sound[before:after].copy()
        _fade_in(sound, _samples(0.008))
        _fade_out(sound, _samples(0.008))
        if n:
            breath = np.zeros(_samples(PAUSE_S["."] - 0.15), sound.dtype)
            out.append(breath)
            at += len(breath) / SAMPLE_RATE
        out.append(sound)
        offset = (start + before) / SAMPLE_RATE
        words += [
            [shown, max(0, a - offset) + at, b - offset + at]
            for shown, a, b in all_words[first:end]
        ]
        at += len(sound) / SAMPLE_RATE
    return np.concatenate(out), words


def settle_times(times, audio):
    """Where the voice is silent between two words, the sound itself says where one ends and the
    next begins. Moves the times."""
    fine = level(audio, 0.01) * LEVEL / _speech_rms(audio, level(audio))
    quiet = _silences(fine, 0.004, 0.08)
    middles = [(start + end) / 2 for _, start, end in times]
    for word, following, middle, next_middle in zip(times, times[1:], middles, middles[1:]):
        gaps = [(a, b) for a, b in quiet if middle < (a + b) / 2 < next_middle and b - a > 0.1]
        if gaps:
            word[2] = max(word[1] + 0.02, gaps[0][0] + 0.01)
            following[1] = min(following[2] - 0.02, max(gaps[-1][1] - 0.01, middle))
    if not quiet:
        return
    first_start, first_end = quiet[0]
    last_start, last_end = quiet[-1]
    if first_start < 0.02 and first_end < middles[0]:
        times[0][1] = first_end - 0.01
    if last_end > len(audio) / SAMPLE_RATE - 0.02 and last_start > middles[-1]:
        times[-1][2] = last_start + 0.01


def down(audio):
    """24 to 16 kHz, as scipy.signal.resample_poly(audio, 2, 3) does it; importing scipy costs more
    than all the rest of the check."""
    places = np.arange(-30, 31)
    weights = np.sinc(places / 3) * np.kaiser(61, 5.0)
    spread = np.zeros(len(audio) * 2)
    spread[::2] = audio
    smooth = np.convolve(spread, weights * 2 / weights.sum())[30:]
    return smooth[: len(spread)][::3].astype(np.float32)
