"""What is written to out.json."""

import json
import math

from settings import VOICES
from store import line_key, read_sound, save_json, save_sound, sound_seconds, touch


def _join_parts(store, parts):
    """The wav of a line that is made of several takes, and its words."""
    file = store.verdict(line_key(parts))
    wav = file.with_suffix(".wav")
    if not wav.exists() or not file.exists():
        from cutting import join

        audio, words = join(
            [
                (
                    read_sound(store.verdict(part.verdict["key"]).with_suffix(".wav")),
                    part.verdict["words"],
                    part.first,
                    part.end,
                    part.verdict["mids"],
                )
                for part in parts
            ]
        )
        save_sound(wav, audio)
        save_json(file, words)
    touch(wav, file)
    return wav, json.loads(file.read_text())


def pitch_of(who, parts):
    """In Hz: how high the line was said, and how high this voice usually is. Of several takes the
    one farthest from that; None where nobody measured it."""
    usual = VOICES[who]["pitch_hz"]
    measured = [part.verdict["pitch"] for part in parts if part.verdict.get("pitch")]
    if not measured:
        return None
    return [max(measured, key=lambda hertz: abs(math.log(hertz / usual))), usual]


def line_result(store, who, parts, spelled):
    for part in parts:
        verdict = store.verdict(part.verdict["key"])
        take = store.take(part.verdict["take"])
        touch(verdict, verdict.with_suffix(".wav"), take, take.with_suffix(".json"))
    if len(parts) == 1:
        verdict = parts[0].verdict
        wav = store.verdict(verdict["key"]).with_suffix(".wav")
        words = verdict["words"]
    else:
        wav, words = _join_parts(store, parts)
    duration = sound_seconds(wav)
    flat = [
        " ".join(shown for shown, _, _ in part.verdict["words"][first:end])
        for part in parts
        for first, end in part.flat
    ]
    return dict(
        wav=str(wav),
        duration=round(duration, 4),
        words=word_times(words, duration),
        faults=[fault for part in parts for fault in part.faults],
        takes=max(part.takes for part in parts),
        flat=flat,
        spelled=spelled,
        pitch=pitch_of(who, parts),
    )


def word_times(words, duration):
    """From and to of every word. Of a word that is hardly heard before a pause, the cut can lie
    before its beginning: it ends where it begins."""
    return [
        [round(start, 3), round(max(start, min(end, duration)), 3)] for _, start, end in words
    ]


def two_ways(plans):
    """Names that are said in two ways in one film."""
    ways = {}
    for i, parts in enumerate(plans):
        for part in parts or []:
            for word, (how, wrote) in part.verdict["said"].items():
                if how:
                    ways.setdefault(word, {}).setdefault(how, (i, wrote))
    return [
        dict(
            word=word,
            lines=[line for line, _ in heard.values()],
            heard=[wrote for _, wrote in heard.values()],
        )
        for word, heard in ways.items()
        if len(heard) > 1
    ]
