// board: where the sugar of a meal goes. Each sentence gives the next picture as a small patch of the last one; the second case starts again with .jump().
import { ask, board, film, say, show, think } from 'onword';

export default film(
  'Why the sugar in the blood falls again',
  { colours: { sugar: ['yellow', 'bread'], insulin: 'blue' } },
  () => {
    const body = board({
      gut: { at: [1, 1] },
      pancreas: { at: [1, 2] },
      blood: { at: [2, [1, 2]] },
      muscle: { at: [3, [1, 2]], sub: 'doors shut' },
      'gut -> blood': {},
      'pancreas -> blood': {},
      'blood -> muscle': { state: 'no' },
      level: { bar: 0.3, name: 'sugar in the blood', as: 'sugar', at: [[1, 3], 3] },
    });
    show(body);
    say`Bread is made ${() => body.to({ meal: { card: 'bread', in: 'gut' } })}of long chains of sugar, and the gut ${() => body.to({ meal: { card: 'sugar' } })}cuts them into single ones.`;
    say`They go ${() => body.to({ meal: { in: 'blood' }, level: { bar: 0.9 } })}into the blood, and the level there rises.`;
    say`A muscle could burn this sugar, ${() => body.mark('muscle')}but its doors are shut.`;
    say`Now the pancreas ${() => body.to({ key: { card: 'insulin', in: 'blood' } }, { move: { key: 'pancreas' } })}feels the high level, and sends insulin.`;
    say`Insulin ${() => body.to({ key: { in: 'muscle' }, muscle: { sub: 'doors open' }, 'blood -> muscle': { state: null } })}opens the doors of the muscle.`;
    say`The sugar ${() => body.to({ meal: { in: 'muscle' }, level: { bar: 0.35 } })}goes in, and the level falls.`;
    const ill = { state: 'no', sub: 'no insulin' };
    ask`What happens after the same meal ${() => body.jump({ pancreas: ill, meal: { card: 'sugar', in: 'blood' }, level: { bar: 0.9 } })}when the pancreas makes no insulin?`;
    think(5);
    say`Nothing opens ${() => body.mark('blood -> muscle')}the doors, so the sugar ${() => body.mark('level')}stays in the blood.`;
    say`This illness ${() => body.to({ name: { words: 'diabetes, type 1' } })}is called diabetes of type one.`;
  },
);
