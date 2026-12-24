"""What is spoken for a line, and which takes it is made of."""

import unittest

from support import words_in
from takes import solve

LINE = "Look here. You find Lou. That is before Nora."
WORDS = len(LINE.split())
LOU = LINE.split().index("Lou.")

LOU_RUNS_ON = dict(
    faults=[(LOU, "Lou.", "runs on without a pause into the next sentence")],
    open=[LOU],
)
LOOK_IS_WRONG = dict(faults=[(0, "Look", "heard [l ʊ]")])
LOU_IS_WRONG = dict(faults=[(LOU, "Lou.", "heard [l iː]")])
FAR_FROM_USUAL = dict(off=2.4, far=4.1)


def _script(*texts):
    """The lines of a film as `solve` takes them."""
    lines = [dict(who="narrator", text=text, w=words_in(text)) for text in texts]
    before = [[], *(line["w"] for line in lines)]
    return [dict(line=line, before=words) for line, words in zip(lines, before)]


def _speak(script, verdicts):
    """Speaks on paper until every line is there. Takes are right and near the usual voice when
    `verdicts`, by text and seed, says nothing else. Returns the parts of each line, and the text of
    every take that was asked for."""
    heard = {}
    asked = []

    def known(take):
        return heard.get((take["text"], take["seed"]))

    while True:
        need = []
        plans = [solve(line, 0, len(line["line"]["w"]), known, need) for line in script]
        if not need:
            return plans, asked
        for take in need:
            text = take["text"]
            seed = take["seed"]
            asked.append(text)
            verdict = verdicts.get((text, seed), {})
            heard[text, seed] = dict(faults=[], text=text, seed=seed) | verdict


def _speak_line(*first_verdicts):
    """Speaks LINE, whose first takes get these verdicts. Returns the parts it is made of, as
    (text, seed, first word, end), and the texts asked for."""
    verdicts = {(LINE, seed): verdict for seed, verdict in enumerate(first_verdicts, 1)}
    [parts], asked = _speak(_script(LINE), verdicts)
    used = [(part.verdict["text"], part.verdict["seed"], part.first, part.end) for part in parts]
    return used, asked


class LinesInOneBreath(unittest.TestCase):
    def test_a_line_that_changes_is_the_only_one_spoken_again(self):
        others = [LINE, "Half of it goes too.", "Then the next one comes."]
        _, before = _speak(_script("One name is out.", *others), {})
        _, after = _speak(_script("One name is out. It is quick.", *others), {})
        self.assertEqual(set(after) - set(before), {"One name is out. It is quick."})

    def test_a_right_take_near_the_usual_voice_is_enough(self):
        used, asked = _speak_line(dict(off=0.5))
        self.assertEqual(asked, [LINE])
        self.assertEqual(used, [(LINE, 1, 0, WORDS)])

    def test_a_line_that_is_wrong_is_tried_twice_more_in_one_breath(self):
        used, asked = _speak_line(LOU_RUNS_ON)
        self.assertEqual(asked, [LINE] * 3)
        self.assertEqual(used, [(LINE, 2, 0, WORDS)])

    def test_of_two_right_takes_the_one_nearer_to_the_usual_voice_is_used(self):
        used, _ = _speak_line(LOU_RUNS_ON, dict(off=1.4), dict(off=0.6))
        self.assertEqual(used, [(LINE, 3, 0, WORDS)])

    def test_a_first_take_far_from_the_usual_pitch_competes_with_two_more(self):
        used, _ = _speak_line(FAR_FROM_USUAL, dict(off=3), dict(off=0.5))
        self.assertEqual(used, [(LINE, 3, 0, WORDS)])

    def test_a_first_take_far_from_the_usual_pitch_stays_when_no_right_one_is_nearer(self):
        used, _ = _speak_line(FAR_FROM_USUAL, dict(off=3), LOOK_IS_WRONG)
        self.assertEqual(used, [(LINE, 1, 0, WORDS)])


class LinesJoinedFromSentences(unittest.TestCase):
    def test_sentences_that_are_right_in_one_take_or_another_are_joined(self):
        used, asked = _speak_line(LOOK_IS_WRONG, LOU_IS_WRONG, LOU_IS_WRONG)
        self.assertEqual(asked, [LINE] * 3)
        self.assertEqual(used, [(LINE, 2, 0, 2), (LINE, 1, 2, WORDS)])

    def test_a_sentence_that_always_runs_on_is_spoken_by_itself_and_so_is_the_next(self):
        used, asked = _speak_line(LOU_RUNS_ON, LOU_RUNS_ON, LOU_RUNS_ON)
        by_itself = ["Look here. You find Lou."] * 3 + ["That is before Nora."] * 3
        self.assertEqual(asked, [LINE] * 3 + by_itself)
        self.assertEqual(used[0], (LINE, 1, 0, 2))

    def test_a_short_sentence_is_spoken_after_the_one_before_it_until_that_fails(self):
        script = _script("You want the first.", "Lia.")[1:]
        with_run_up = "You want the first. Lia."
        wrong = dict(faults=[(0, "Lia.", "x")])
        _, asked = _speak(script, {(with_run_up, seed): wrong for seed in (1, 2, 3)})
        self.assertEqual(asked, [with_run_up] * 3 + ["Lia."] * 5)


class SentencesThatNoTakeHasRight(unittest.TestCase):
    def test_after_eight_takes_the_word_that_failed_is_named(self):
        text = "Then Zorp comes back."
        wrong = dict(faults=[(1, "Zorp", "heard [z ɔː]")])
        [parts], asked = _speak(_script(text), {(text, seed): wrong for seed in range(1, 9)})
        self.assertEqual(asked, [text] * 8)
        self.assertEqual(parts[0].faults, [["Zorp", "heard [z ɔː]", 8]])
