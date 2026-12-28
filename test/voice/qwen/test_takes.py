"""What is spoken for a line, and which takes it is made of."""

import types
import unittest

from support import words_in
from takes import ASKING, REST, not_right, solve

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

QUESTION = "So web does everything right?"
FLAT = dict(rises=[[0, 5, 0.3]], off=0.2)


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


def _rising(off):
    return dict(rises=[[0, 5, 7.5]], off=off)


class QuestionsThatSoundLikeStatements(unittest.TestCase):
    def ask(self, verdicts, text=QUESTION):
        """Speaks a question whose takes get these verdicts, by seed. Returns the only part it is
        made of, and how many takes were asked for."""
        by_take = {(text, seed): verdict for seed, verdict in verdicts.items()}
        [[part]], asked = _speak(_script(text), by_take)
        return part, len(asked)

    def test_one_that_rises_is_spoken_once(self):
        part, count = self.ask({1: _rising(0.9)})
        self.assertEqual([part.verdict["seed"], part.flat, count], [1, [], 1])

    def test_of_the_takes_that_rise_the_one_nearest_to_the_usual_voice_is_used(self):
        takes = {seed: FLAT for seed in (1, *ASKING)}
        takes |= {10: _rising(1.8), 12: _rising(0.7), 13: LOOK_IS_WRONG | _rising(0.1)}
        part, count = self.ask(takes)
        self.assertEqual([part.verdict["seed"], part.flat], [12, []])
        self.assertEqual(count, 1 + len(ASKING))

    def test_when_none_rises_the_nearest_right_one_is_used_and_told(self):
        takes = {seed: dict(FLAT, off=1.5) for seed in (1, *ASKING)} | {14: FLAT}
        part, _ = self.ask(takes)
        self.assertEqual([part.verdict["seed"], part.faults, part.flat], [14, [], [(0, 5)]])
        self.assertEqual(part.takes, 1 + len(ASKING))

    def test_when_every_other_take_is_wrong_the_flat_one_is_used(self):
        part, _ = self.ask({1: FLAT} | {seed: LOOK_IS_WRONG for seed in ASKING})
        self.assertEqual([part.verdict["seed"], part.faults, part.flat], [1, [], [(0, 5)]])

    def test_a_take_that_competes_already_spares_the_others(self):
        far_and_flat = FLAT | FAR_FROM_USUAL
        part, count = self.ask({1: far_and_flat, 2: _rising(1.2), 3: FLAT})
        self.assertEqual([part.verdict["seed"], count], [2, 3])

    def test_one_whose_pitch_cannot_be_measured_is_left_as_it_is(self):
        part, count = self.ask({1: dict(rises=[[0, 5, None]])})
        self.assertEqual([part.flat, count], [[], 1])

    def test_in_a_line_that_is_joined_it_is_taken_from_a_take_in_which_it_rises(self):
        text = "Is it Lou? You find Lou."
        runs_on = [(5, "Lou.", "heard [l iː]")]
        flat, rising = [[0, 3, 0.1]], [[0, 3, 6.0]]
        takes = {
            1: dict(faults=runs_on, rises=flat, off=0.1),
            2: dict(faults=runs_on, rises=rising, off=0.9),
            3: dict(faults=[(0, "Is", "heard [ɪ]")], rises=flat, off=0.5),
        }
        by_take = {(text, seed): verdict for seed, verdict in takes.items()}
        [parts], asked = _speak(_script(text), by_take)
        used = [(part.verdict["seed"], part.first, part.end, part.flat) for part in parts]
        self.assertEqual(used, [(2, 0, 3, []), (3, 3, 6, [])])
        self.assertEqual(asked, [text] * 3)


class SentencesThatNoTakeHasRight(unittest.TestCase):
    def test_after_eight_takes_the_word_that_failed_is_named(self):
        text = "Then Zorp comes back."
        wrong = dict(faults=[(1, "Zorp", "heard [z ɔː]")])
        [parts], asked = _speak(_script(text), {(text, seed): wrong for seed in range(1, 9)})
        self.assertEqual(asked, [text] * 8)
        self.assertEqual(parts[0].faults, [["Zorp", "heard [z ɔː]", 8]])

    def test_a_word_that_was_not_listened_to_beside_it_counts_only_where_it_was(self):
        text = "Then Zorp comes back."
        zorp = (1, "Zorp", "heard [z ɔː]")
        back = (3, "back.", "cut out alone it is heard as 'bag'")
        early = dict(faults=[zorp], unheard=[3])
        verdicts = {(text, seed): early for seed in (1, 2, 3)}
        verdicts |= {(text, seed): dict(faults=[zorp, back]) for seed in (4, 5, 6)}
        verdicts |= {(text, seed): dict(faults=[zorp]) for seed in (7, 8)}
        [parts], _ = _speak(_script(text), verdicts)
        self.assertEqual([fault[0] for fault in parts[0].faults], ["Zorp", "back."])
        self.assertEqual(parts[0].faults[1][2], 3)

    def test_the_other_words_are_listened_to_when_the_last_takes_are_wrong_too(self):
        def take(words, group, faults):
            piece = dict(group=group)
            same_words = lambda: words  # noqa: E731
            return types.SimpleNamespace(
                piece=piece, faults=faults, same_words=same_words, is_checked=True
            )

        lost = [take("a", REST, ["wrong"]), take("a", REST, ["wrong"])]
        first = take("b", (2, 3), ["wrong"])
        saved = [take("c", REST, ["wrong"]), take("c", REST, [])]
        self.assertEqual(not_right([*lost, first, *saved]), lost)
