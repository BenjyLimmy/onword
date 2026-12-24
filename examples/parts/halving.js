import { col, film, list, number, say, show } from 'onword';
export default film(
  'Finding one name',
  { colours: { looks: 'blue', wanted: 'green', middle: 'yellow' } },
  () => {
    const names = list(
      [
        'Ada',
        'Ben',
        'Cleo',
        'Dev',
        'Eli',
        'Fay',
        'Gus',
        'Hana',
        'Ivy',
        'Jon',
        'Kai',
        'Lou',
        'Mo',
        'Nora',
        'Oz',
        'Pia',
        'Quin',
        'Rosa',
        'Sam',
        'Tess',
        'Uma',
        'Vik',
        'Wes',
        'Zoe',
      ],
      { across: true, label: 'in alphabetical order' },
    );
    const looks = number(1, { unit: 'look|looks', size: 'l', as: 'looks' });
    const all = col(names);
    show(all);
    say`Twenty-four names, and you want Nora. ${() => {
      names.at(12).as('middle');
      all.add(looks);
    }}Open the list in the middle: Lou comes before Nora.`;
    say`So ${() => names.keep([13, 24])}everything up to Lou can go, and twelve names are left.`;
    say`Look again ${() => {
      names.at(6).as('middle');
      looks.to(2);
    }}in the middle. Rosa comes after Nora, ${() => names.keep([1, 5])}so the names behind it go too.`;
    say`Then ${() => {
      names.at(3).as('middle');
      looks.to(3);
    }}Oz, which is ${() => names.keep([1, 2])}too far as well.`;
    say`And ${() => {
      names.at('Nora').as('wanted');
      looks.to(4);
    }}there it is, ${() => names.keep('Nora')}after four looks.`;
  },
);
