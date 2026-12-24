"""Whether the voice goes up at the end of a question.

Measured on 173 takes of questions that begin like a statement ("So it moves there?"): speech
recognition writes "?" behind 122 of the 142 that rise by this measure, and behind 1 of the 31 that
do not. Every limit from 1.5 to 2.5 half tones sorts them alike. Its "?" itself is no measure: it
goes by the words more than by the melody."""

from tone import RATE, likeness, windows

LEAST_RISE = 2  # half tones
WINDOW = 720  # samples: 45 ms
STEP = 160  # 10 ms
# the pitch is looked for between these shares of the usual one
LOWEST = 0.55
HIGHEST = 2.3
VOICED = 0.55
QUIET = 0.08  # of the loudest: from there on a voice only breathes out
LARGEST_JUMP = 7  # half tones from one step to the next: a voice does not do that
END = 6  # steps with a voice
TAIL = 45
FEWEST = 15  # with fewer there is no melody


def pitch_curve(audio, usual_hz):
    """The pitch of 16 kHz sound in half tones, for every step that has a voice."""
    import numpy as np

    frames = windows(np.pad(audio, (0, max(0, WINDOW - len(audio)))), WINDOW, STEP)
    loudness = np.sqrt((frames**2).mean(1))
    alike = likeness(frames)
    first = int(RATE / (HIGHEST * usual_hz))
    lag = alike[:, first : int(RATE / (LOWEST * usual_hz)) + 1].argmax(1) + first
    sure = alike[np.arange(len(alike)), lag]
    steps = np.where(
        (sure > VOICED) & (loudness > QUIET * loudness.max()),
        12 * np.log2(RATE / lag / usual_hz),
        np.nan,
    )
    for i in range(1, len(steps)):
        if abs(steps[i] - steps[i - 1]) > LARGEST_JUMP:
            steps[i] = np.nan
    return steps[np.isfinite(steps)]


def rise(steps):
    """How many half tones the end of a pitch curve lies above the lowest point shortly before it.
    0 when it lies nearer to that point than to the highest one: what falls far and turns up a
    little at the end has fallen. None when there is too little voice to tell."""
    import numpy as np

    if len(steps) < FEWEST:
        return None
    smooth = np.median(windows(np.pad(steps, 2, mode="edge"), 5, 1), axis=1)[-TAIL:]
    end = np.median(smooth[-END:])
    up = end - smooth.min()
    return round(float(up), 1) if up >= smooth.max() - end else 0.0


def rises(asked, audio, words, mids, usual_hz):
    """[[from, to, rise]] for these questions [(from, to)] of a take that was cut: its sound at 24
    kHz, its words with their times, and the samples at which one sentence ends and the next
    begins. The end is that of the sound: the voice often goes up after the last sound that the ear
    has marked."""
    from cutting import down
    from settings import SAMPLE_RATE

    out = []
    for first, end in asked:
        start = int(words[first][1] * SAMPLE_RATE)
        sound = down(audio[start : mids.get(end - 1, len(audio))])
        out.append([first, end, rise(pitch_curve(sound, usual_hz))])
    return out


def flat(found, first=0, end=None):
    """Which of what `rises` has found, [(from, to)] among these words, sounds like a statement."""
    return [
        (a, b)
        for a, b, half_tones in found
        if a >= first
        and (end is None or b <= end)
        and half_tones is not None
        and half_tones < LEAST_RISE
    ]
