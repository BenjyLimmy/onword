"""What is right and wrong with a take."""

import re
from dataclasses import dataclass, field

import numpy as np

from alignment import FRAME_S, Heard, listen
from cutting import cut, down, settle_times
from ears import PADDING_S, Ear, WordEar
from machine import free_memory, timed
from matching import readable, same_word
from melody import flat, rises
from models import LETTER_EAR, SOUND_EAR
from questions import rising_ends
from settings import SAMPLE_RATE, VOICES
from sound_names import ACCEPTED, rough
from takes import not_right, right_sentences, sentences
from tone import FAR, brightness, distance, half_tones, pitch, wrong_pace
from tone import RATE as EAR_RATE
from word_lists import SMALL

# an ear marks a sound where it is sure of it, a little after it starts
EARLY_S = 0.03
LATE_S = 0.05
SHORTEST_WORD_S = 0.02
WRONG_VOICE = 5  # half tones from the usual pitch
GLIDES = set("ɹ j w ʔ h ə ɐ ɪ ᵻ i iː ʊ uː ɚ".split())
# by its first strong vowel one tells two ways to say a name apart
STRONG_VOWELS = {
    vowel: n
    for n, vowels in enumerate(("iː i ɪ iə ɪɹ", "eɪ ɛ ɛɹ", "aɪ aɪɚ", "æ", "ɑː ɑːɹ", "uː ʊ"), 1)
    for vowel in vowels.split()
}
# seconds of the neighbours before and after a word that is cut out: each look takes more of them
FIRST_LOOK = (0.05, 0.04)
MORE_LOOKS = ((0.09, 0.07), (0.14, 0.09))


@dataclass
class Reading:
    """What the ears made of one word."""

    place: int  # in the words of the take, the run-up included
    sounds: Heard
    letters: str
    is_spelled: bool  # the letters are those of the word
    alone: list = field(default_factory=list)  # as heard when it was cut out
    good: int = 0  # how many of these were right


class Take:
    """A spoken piece, and all that the checks find out about it."""

    def __init__(self, piece, audio, ended):
        self.piece = piece
        self.voice = VOICES[piece["who"]]
        self.raw = audio
        self.for_ears = down(audio)
        self.run = len(piece["run"])
        self.words = piece["run"] + piece["w"]
        self.faults = [] if ended else [(None, None, "the voice did not stop by itself")]
        self.said = {}  # for names no list holds: its strong vowel, and what an ear wrote
        self.doubtful = []  # readings of words that are to be heard alone
        self.is_checked = False

    def hear_sounds(self, ear, sounds):
        for word, variants in zip(self.words, sounds.want(self.words)):
            word.want = [[sound for sound in it if sound in ear.vocab] for it in variants]
        wanted = [word.want for word in self.words]
        self.sounds = listen(ear(self.for_ears), wanted, ear.vocab, ACCEPTED)

    def hear_letters(self, ear):
        wanted = [
            [[c for c in re.sub(r"[^A-Z']", "", word.said.upper()) if c in ear.vocab]]
            for word in self.words
        ]
        self.letters = listen(ear(self.for_ears), wanted, ear.vocab, {})

    def set_times(self):
        self.times = []
        last = 0.0
        for word, heard in zip(self.words, self.sounds):
            start = end = last
            if heard:
                start = max(last, heard.first * FRAME_S - PADDING_S - EARLY_S)
                end = heard.last * FRAME_S - PADDING_S + LATE_S
            self.times.append([word.shown, start, max(end, start + SHORTEST_WORD_S)])
            last = start
        for time, following in zip(self.times, self.times[1:]):
            time[2] = min(time[2], max(time[1] + SHORTEST_WORD_S, following[1]))
        settle_times(self.times, self.raw)

    def fault(self, place, why):
        self.faults.append((place - self.run, self.words[place].shown, why))

    def check_words(self, sounds):
        for place in range(self.run, len(self.words)):
            word = self.words[place]
            heard = self.sounds[place]
            if not word.said:
                continue
            if not heard:
                self.fault(place, "not said")
                continue
            reading = _read(place, word, heard, self.letters[place], sounds)
            if word.unknown == "guessed" and readable(word, heard.wrote):
                vowels = (STRONG_VOWELS[it] for it in heard.wrote if it in STRONG_VOWELS)
                self.said[word.core] = next(vowels, 0), reading.letters
                continue
            why = _word_fault(word, reading)
            if why:
                self.fault(place, why)
            elif word.alone and (word.listed or not _is_certain(word, reading)):
                self.doubtful.append(reading)

    def cut(self):
        piece = self.piece
        voice = self.voice
        self.cut_out = cut(piece, self.raw, self.times)
        self.faults += self.cut_out.faults
        self.rises = rises(
            rising_ends(piece["w"]),
            self.cut_out.audio,
            self.cut_out.words,
            self.cut_out.mids,
            voice["pitch_hz"],
        )
        count = len(self.cut_out.words)
        seconds = len(self.cut_out.audio) / SAMPLE_RATE
        self.pace = count / len(self.cut_out.audio) * SAMPLE_RATE
        self.pitch = pitch(self.for_ears)
        self.off = distance(voice, self.pitch, self.pace, brightness(self.for_ears))
        steps = half_tones(self.pitch, voice)
        self.far = round(steps, 1) if count > 5 and abs(steps) > FAR else 0
        usual = voice["words_per_second"]
        if wrong_pace(piece["w"], seconds, usual):
            why = f"pace {self.pace:.1f} words a second, usually {usual}"
            self.faults.append((None, None, why))
        if abs(steps) > WRONG_VOICE:
            why = f"pitch {self.pitch:.0f} Hz, usually {voice['pitch_hz']}"
            self.faults.append((None, None, why))

    def doubtful_and_kept(self):
        """The doubtful words of the sentences that can be kept."""
        spans = sentences(self.piece["w"])
        keep = right_sentences(self.faults, self.cut_out.runs_on, spans)
        kept = [span for span, is_right in zip(spans, keep) if is_right]
        return [
            reading
            for reading in self.doubtful
            if any(first <= reading.place - self.run < end for first, end in kept)
        ]

    def clip(self, place, before, after):
        """The sound of one word, with a little of its neighbours."""
        _, start, end = self.times[place]
        first = max(0, int((start + EARLY_S - 0.03 - before) * EAR_RATE))
        return self.for_ears[first : int((end - LATE_S + 0.04 + after) * EAR_RATE)]

    def same_words(self):
        """Takes with the same value are of the same words."""
        return id(self.piece["line"]), self.piece["a"], self.piece["b"]

    def is_flat(self):
        """A question in it sounds like a statement."""
        return bool(flat(self.rises))

    def rank(self):
        return bool(self.faults), self.is_flat(), self.off, self.piece["seed"]

    def verdict(self):
        return dict(
            p=self.piece,
            audio=self.cut_out.audio,
            words=self.cut_out.words,
            mids=self.cut_out.mids,
            open=self.cut_out.runs_on,
            faults=self.faults,
            said=self.said,
            rises=self.rises,
            off=self.off,
            far=self.far,
            unheard=[it.place - self.run for it in self.doubtful if not it.alone],
            pace=self.pace,
            pitch=self.pitch,
        )


def _read(place, word, heard, letters, sounds):
    wrote = "".join(letters.wrote).replace("|", " ").strip().lower() if letters else ""
    is_spelled = same_word(word, wrote, sounds)
    if word.kind == "caps":
        by_letter = " ".join(word.said.removesuffix("s").lower())
        is_spelled = is_spelled and wrote.startswith(by_letter)
    return Reading(place, heard, wrote, is_spelled)


def _word_fault(word, reading):
    heard = reading.sounds
    wrote = f"heard [{' '.join(heard.wrote)}]"
    extra = [
        sound
        for sound in heard.extra
        if sound not in GLIDES and not any(sound in ACCEPTED.get(it, ()) for it in heard.variant)
    ]
    least = 0.3 if word.kind == "common" else 0.35
    if heard.sure < least and not reading.is_spelled:
        return f"{wrote} and {reading.letters or 'nothing'!r}"
    if word.kind == "caps" and heard.sure < 0.2:
        return wrote
    if word.kind == "term" and word.unknown is None and heard.sure < 0.35:
        return f"its {heard.least} is not clear, {wrote}"
    if word.core.lower() not in SMALL and heard.ending < 0.25:
        return f"its ending is not heard: [{' '.join(heard.wrote)}]"
    if extra and not reading.is_spelled:
        return f"extra sound {' '.join(extra)}, heard {reading.letters!r}"
    if len(extra) >= 2 and len(heard.wrote) > len(heard.variant) + 1:
        return f"stutter, {wrote}"
    return None


def _is_certain(word, reading):
    """Both ears are sure of it, or every sound was heard, however the letters are guessed."""
    heard = reading.sounds
    if reading.is_spelled and heard.sure >= 0.5:
        return True
    wanted = {rough("".join(variant)) for variant in word.want}
    return heard.sure >= 0.8 and rough("".join(heard.wrote)) in wanted


def judge(items, sounds):
    """items: [(piece, audio at 24 kHz, whether it ended by itself)]. Returns for each what is right
    and wrong with it, or None when another take of the same words is right and nearer to the usual
    voice. One model at a time goes over all of them."""
    with timed("prepare"):
        sounds = sounds()
        takes = [Take(*item) for item in items]
    with timed("sound check"):
        ear = Ear(SOUND_EAR)
        for take in takes:
            take.hear_sounds(ear, sounds)
        del ear
        free_memory()
    with timed("letter check"):
        ear = Ear(LETTER_EAR)
        for take in takes:
            take.hear_letters(ear)
        del ear
        free_memory()
    for take in takes:
        take.set_times()
        take.check_words(sounds)
    with timed("cut"):
        for take in takes:
            take.cut()
    with timed("word check"):
        _check_words_alone(takes, sounds)
        free_memory()
    return [take.verdict() if take.is_checked else None for take in takes]


def _in_turns(takes):
    """The takes of the same words one after the other, the best first: [[first ones], ...]."""
    groups = {}
    for take in takes:
        groups.setdefault(take.same_words(), []).append(take)
    turns = [[] for _ in range(max(map(len, groups.values())))]
    places = {}
    for group in groups.values():
        for place, take in enumerate(sorted(group, key=Take.rank)):
            places[id(take)] = place
    for take in takes:
        turns[places[id(take)]].append(take)
    return turns


def _check_words_alone(takes, sounds):
    """Cuts doubtful words out and has them written down, one take of the same words after the other
    until one is right and its questions rise."""
    ear = None
    for turn in _in_turns(takes):
        enough = {
            take.same_words()
            for take in takes
            if take.is_checked and not take.faults and not take.is_flat()
        }
        asked = []
        for take in turn:
            if take.same_words() in enough:
                continue
            take.is_checked = True
            asked += [(take, reading) for reading in take.doubtful_and_kept()]
        if asked:
            ear = ear or WordEar()
            _hear_alone(ear, asked, sounds)
    # beside a word that is wrong the others were not heard yet: an author wants to know of all
    asked = [
        (take, reading)
        for take in not_right(takes)
        for reading in take.doubtful
        if not reading.alone
    ]
    if asked:
        _hear_alone(ear or WordEar(), asked, sounds)


def _hear_alone(ear, asked, sounds):
    """asked: [(take, reading)] of doubtful words. One that is not right alone is a fault."""
    _look(ear, asked, FIRST_LOOK, sounds)
    left = [(take, reading) for take, reading in asked if not reading.good]
    for around in MORE_LOOKS:
        _look(ear, left, around, sounds)
    for take, reading in left:
        if reading.good < 2 or take.words[reading.place].strict:
            heard = ", ".join(repr(" ".join(text.split()[:4])) for text in reading.alone)
            take.fault(reading.place, f"cut out alone it is heard as {heard}")


def _look(ear, asked, around, sounds):
    if not asked:
        return
    texts = ear([take.clip(reading.place, *around) for take, reading in asked])
    for (take, reading), text in zip(asked, texts):
        word, *following = take.words[reading.place : reading.place + 2]
        blends = reading.is_spelled and reading.sounds.sure > 0.4
        reading.alone.append(text)
        reading.good += same_word(
            word, text, sounds, True, blends, following[0] if following else None
        )
