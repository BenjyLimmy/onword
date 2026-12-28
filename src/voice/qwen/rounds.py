"""One round: which takes to speak, and what is kept of them and of their verdicts."""

import json

from melody import flat
from store import ROWS, read_sound, save_json, save_sound, take_key, verdict_key
from takes import AGAIN, ASKING, REST, piece, sentences

KEPT = ("faults", "words", "mids", "open", "said", "rises", "off", "far", "unheard")
OVER = {"over": True, "faults": [[None, None, "another take is nearer"]]}


def takes_to_speak(store, need):
    """The takes, longest first, and how many of them were asked for. Rows that would stay empty
    speak what may be asked for next, for nothing extra."""
    rows = [take for take in need if not store.has_take(take)]
    rows.sort(key=lambda take: -len(take["text"]))
    count = len(rows)
    if count % ROWS == 0:
        return rows, count
    longest = len(rows[-(count % ROWS)]["text"])
    asked = {take_key(take) for take in need}
    for seed in AGAIN + REST:
        for take in need:
            if len(rows) % ROWS == 0:
                return rows, count
            if take["seed"] in ASKING:
                continue
            if seed >= REST[0] and len(sentences(take["w"])) > 1:
                continue
            more = piece(take, take["a"], take["b"], seed)
            key = take_key(more)
            is_known = key in asked or store.has_take(more)
            if not is_known and len(more["text"]) <= longest:
                rows.append(more)
                asked.add(key)
    return rows, count


def keep_takes(store, rows, spoken):
    for take, (audio, ended) in zip(rows, spoken):
        file = store.take(take_key(take))
        save_sound(file, audio)
        about = dict(who=take["who"], text=take["text"], seed=take["seed"], ended=ended)
        save_json(file.with_suffix(".json"), about)


def takes_to_judge(store, need):
    out = []
    for take in need:
        file = store.take(take_key(take))
        ended = json.loads(file.with_suffix(".json").read_text())["ended"]
        out.append((take, read_sound(file), ended))
    return out


def keep_verdicts(store, need, verdicts):
    """Returns for each line, by its id, what is wrong: {word: why}."""
    wrong = {}
    for take, verdict in zip(need, verdicts):
        file = store.verdict(verdict_key(take))
        if not verdict:
            save_json(file, OVER)
            continue
        save_sound(file.with_suffix(".wav"), verdict["audio"])
        kept = {name: verdict[name] for name in KEPT}
        measured = dict(pace=round(verdict["pace"], 2), pitch=round(verdict["pitch"]))
        save_json(file, dict(kept, over=False, **measured))
        for _, word, why in verdict["faults"] or _far_fault(verdict["far"]) or _flat_fault(verdict):
            wrong.setdefault(id(take["line"]), {}).setdefault(word, why)
    return wrong


def _flat_fault(verdict):
    if not flat(verdict["rises"]):
        return []
    return [(0, None, "right, but its question does not rise at the end")]


def _far_fault(far):
    if not far:
        return []
    side = "above" if far > 0 else "below"
    return [(0, None, f"right, but {abs(far)} half tones {side} the usual voice")]
