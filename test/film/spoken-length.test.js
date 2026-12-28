// How long a line will take to say, and the words the voice cannot read.
import { test } from 'node:test';
import { box, film as filmOf, say, show } from 'onword';
import { unsayable } from '../../src/film/index.js';
import { estimate } from '../../src/film/spoken-length.js';
import { ok, same } from '../support/assert.js';
import { build, evenWords, everyProblem } from '../support/build.js';
import { expectAmong, expectText } from '../support/problems.js';

/** Lines of finished films, each with who speaks it and the seconds that the voice took. */
const SPOKEN_LINES = [
  [
    'narrator',
    'One machine runs a program, a web server. At two at night the power fails, and the program is gone.',
    6.51,
  ],
  [
    'narrator',
    'Its kind says what it is, its name says which one, and the spec says what you want: run this image.',
    6.45,
  ],
  [
    'narrator',
    'Then the next Kubernetes version comes out. This move is yours to start, in both clusters.',
    5.46,
  ],
  [
    'narrator',
    'The scheduler does not count what is used. It counts requests: the CPU and memory each container asks for. web asks for four gibibytes, orders for three, db for five.',
    11.48,
  ],
  ['narrator', 'After fifty seconds of silence, the control plane marks the node NotReady.', 4.22],
  ['narrator', 'The program web is working on four requests. Now you delete its pod.', 4.38],
  [
    'narrator',
    "Then comes scoring: several scores give points. By default, one favours the node with more left unrequested, another a node that has the pod's image already. The highest total wins: node 4.",
    12.39,
  ],
  ['narrator', 'The Deployment makes a replacement, but it is not ready yet.', 3.65],
  ['narrator', 'When the new pod is ready, the second is evicted, and replaced too.', 4.2],
  ['learner', 'And the Service passes every packet on?', 2.31],
  [
    'narrator',
    'Three people open your shop. The pod writes down the client it sees, and three times it is the same address.',
    6.36,
  ],
  [
    'narrator',
    'Follow the request from the rule to the pod, and stop at the first thing that is not right.',
    4.24,
  ],
  ['narrator', 'The user dev asks for the pods in namespace web, and there they are.', 4.86],
  [
    'narrator',
    'No. Valid YAML goes through, even when what it says is wrong. Take the spaces out again, and host out of the values.',
    8.06,
  ],
  [
    'narrator',
    "Neither question reads the other's answer. So OutOfSync and fine is normal, right after a merge.",
    6.11,
  ],
  ['narrator', 'No, it stays: Ansible keeps no list of what it made.', 3.83],
  [
    'narrator',
    'Add a new block to the folder: a log group, where AWS keeps logs. Again two entries, with a plus: created once per call.',
    8.44,
  ],
  [
    'narrator',
    'Later the queue grows again. A new alert waits from zero: one minute, two minutes, three minutes without a gap. Now it is firing.',
    8.52,
  ],
];

test('speech: the estimated length of real lines is that of the voice', () => {
  const sumOf = (secondsOf) => SPOKEN_LINES.reduce((sum, line) => sum + secondsOf(line), 0);
  const estimated = sumOf(([who, text]) => estimate(text.split(' '), who).duration);
  const spoken = sumOf(([, , seconds]) => seconds);
  const ratio = estimated / spoken;

  ok(Math.abs(ratio - 1) < 0.03, `${((ratio - 1) * 100).toFixed(1)} % off`);
});

test('speech: signs, formulas and addresses are words that the voice cannot say', () => {
  const words = ['×', 'n^2', '1/2', '192.0.2.10', 'https://a.b/c', 'web.shop.svc.cluster.local'];

  same(
    words.filter((word) => !unsayable(word)),
    [],
    'taken for words that it can say:',
  );
});

test('speech: short names, amounts and usual signs are words that the voice can say', () => {
  const words = [
    'web.shop',
    '50%',
    '$5',
    '4e2',
    'CI/CD',
    'v1.2',
    '—',
    '"yes,"',
    '3,200',
    'twenty-one',
  ];

  same(
    words.filter((word) => unsayable(word) !== null),
    [],
    'taken for words that it cannot say:',
  );
});

test('speech: what the voice leaves out is named with the word to write', () => {
  const film = build(() => {
    show(box('a'));
    say`Two × three.`;
  });

  expectText(unsayable('×')[1], /times/);
  expectAmong(everyProblem(film), /the voice does not say the "×"/);
});

test('speech: a sign that a term says together with the words beside it is not left out', () => {
  const told = (terms) => {
    const body = () => {
      show(box('a'));
      say`So 2 × 3 is six.`;
    };
    const made = filmOf('t', { terms }, body).build(evenWords);
    return everyProblem(made).filter((what) => /does not say/.test(what)).length;
  };
  same(told({ '2 × 3': 'two times three' }), 0);
  same(told({ '×': 'times' }), 1, 'a sign by itself:');
  same(told({ '2 × 4': 'two times four' }), 1, 'other words:');
});
