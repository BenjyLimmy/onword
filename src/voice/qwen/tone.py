"""How far a take is from the usual voice."""

import math

# half tones a line may lie above or below the usual voice before it is said again: neighbours that
# differ more sound like two people
FAR = 2.5
RATE = 16000


def windows(audio, size, step):
    import numpy as np

    return np.lib.stride_tricks.sliding_window_view(audio, size)[::step]


def likeness(frames):
    """How much each frame is like itself some samples later, 1 at most: [frame, samples later]. It
    is most after one period of a voice."""
    import numpy as np

    size = frames.shape[1]
    window = np.hanning(size)

    def autocorrelation(frames):
        return np.fft.irfft(np.abs(np.fft.rfft(frames, 2 * size)) ** 2)[..., :size]

    own = autocorrelation(window)
    alike = autocorrelation((frames - frames.mean(1, keepdims=True)) * window)
    return alike / (alike[:, :1] + 1e-9) / (own / own[0] + 1e-3)


def pitch(audio):
    """Median pitch in Hz of 16 kHz sound, by autocorrelation."""
    import numpy as np

    lags = slice(35, 246)  # 65 to 460 Hz
    frames = windows(audio, 800, 320)
    loudness = np.sqrt((frames**2).mean(1))
    alike = likeness(frames[loudness > 0.1 * loudness.max()])
    lag = alike[:, lags].argmax(1) + lags.start
    is_voiced = alike[np.arange(len(alike)), lag] > 0.5
    return float(np.median(RATE / lag[is_voiced])) if is_voiced.any() else 0.0


def brightness(audio):
    """How much of 16 kHz speech lies above 3 kHz, in dB against what lies below."""
    import numpy as np

    size = 512
    frames = windows(audio, size, 256)
    energy = (frames**2).mean(1)
    loud = frames[energy > 0.01 * energy.max()] * np.hanning(size)
    power = (np.abs(np.fft.rfft(loud)) ** 2).mean(0)
    return float(10 * np.log10(power[96:].sum() / power[7:96].sum()))


def half_tones(hertz, voice):
    return 12 * math.log2(hertz / voice["pitch_hz"]) if hertz else 0


def distance(voice, hertz, pace, bright):
    """How far a take is from the usual voice, in the spread that the lines of an approved film
    have."""
    return round(
        math.hypot(
            half_tones(hertz, voice) / 1.3 if hertz else 2,
            math.log(pace / voice["words_per_second"]) / 0.14,
            (bright - voice["bright_db"]) / 2,
        ),
        3,
    )


def wrong_pace(words, seconds, usual):
    """Far from the usual words a second; a written word may be several spoken ones: web.shop, DNS,
    4e2."""
    if len(words) <= 5:
        return False
    spoken = sum(max(1, len(word.said.split())) for word in words)
    return len(words) / seconds > 1.55 * usual or spoken / seconds < 0.6 * usual
