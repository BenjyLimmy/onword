import {
  add,
  ask,
  code,
  col,
  film,
  focus,
  link,
  list,
  number,
  row,
  say,
  show,
  table,
} from 'onword';

export default film(
  'How an index finds one row in a million',
  { colours: { wanted: ['yellow', 'ivy'], index: 'blue', full: 'red' } },
  () => {
    const sql = code('sql', `SELECT * FROM users`);
    const question = col(sql);
    const users = table(
      ['row', 'name', 'city'],
      [
        [1, 'mia', 'Oslo'],
        [2, 'cho', 'Lima'],
        [3, 'gus', 'Rome'],
        [4, 'ivy', 'Cairo'],
        [5, 'ada', 'Paris'],
        [6, 'fay', 'Quito'],
        [7, 'ben', 'Delhi'],
        [8, 'eli', 'Seoul'],
        [9, 'dev', 'Tokyo'],
      ],
      { label: 'users' },
    );
    const read = number(0, { unit: 'row read|rows read' });
    show(users);
    say`This table keeps users in the order they signed up.`;
    say`A program ${() => show(row(question, users))}asks for one of them: ${() => sql.to(`SELECT * FROM users\nWHERE name = 'ivy'`)}Ivy.`;
    const at = (n) => {
      users.mark(n);
      read.to(n);
    };
    say`The database cannot know where Ivy is, so it reads ${() => {
      question.add(read);
      at(1);
    }}row one, then ${() => at(2)}two, then ${() => at(3)}three.`;
    say`At ${() => {
      at(4);
      users.at(4).as('wanted');
    }}row four it finds Ivy, and ${() => users.walk(5, 9, (n) => read.to(n))}keeps going: there might be another.`;
    say`With ${() => {
      users.push('...');
      users.set({ label: 'users: 1,000,000 rows' });
    }}a million users, that is ${() => read.to(1000000)}a million rows read for one answer.`;
    ask`Why not keep the table sorted ${() => users.mark('name')}by name?`;

    say`It can only be sorted one way. ${() => {
      users.pop();
      users.at(4).as(null);
      users.set({ label: 'users' });
    }}So the database keeps a second list.`;
    const index = users.copy('name', 'row', { as: 'index', label: 'index' });
    say`It takes ${() => show(row(index, users))}a copy of each name with its row number. Then it ${() => index.sort()}sorts the copy by name: Ada first, then Ben, then Cho.`;
    let two;
    let three;
    let four;
    say`Then it cuts the copy into ${() => {
      [two, three] = index.split(3, 6);
    }}pages, the blocks a database reads in one go.`;
    const front = list(['ada', 'dev', 'gus'], { as: 'index', label: 'front page' });
    const pages = col(index, two, three, { gap: 'near' });
    const turn = [
      link(front.at('ada'), index),
      link(front.at('dev'), two),
      link(front.at('gus'), three),
    ];
    say`One more ${() => {
      index.set({ label: null });
      show(row(front, pages, users));
    }}page goes in front. It holds ${() => add(...turn)}the first name of every page.`;

    const ivy = three.at('ivy → 4');
    const jump = link(ivy, users.at(4), { as: 'wanted' });
    say`Look for Ivy again. She comes ${() => front.at([1, 2]).out()}after Gus, so ${() => {
      turn[2].send('ivy', { as: 'wanted' });
      ivy.as('wanted');
    }}turn to page three. There she is, ${() => {
      jump.send('row 4', { as: 'wanted' });
      users.at(4).as('wanted');
    }}and her row is number four.`;
    say`Two pages ${() => focus(front, three, users.at(4), turn[2], jump)}and one row. The other ${() => {
      for (const n of [1, 2, 3, 5, 6, 7, 8, 9]) users.at(n).out();
    }}eight were never touched.`;
    ask`So why not ${() => users.mark('city')}index every column?`;

    say`Because ${() => {
      focus(users);
      for (const n of [1, 2, 3, 5, 6, 7, 8, 9]) users.at(n).back();
      front.at([1, 2]).back();
    }}every write pays. Add Hal, and the table ${() => users.push([10, 'hal', 'Accra'])}takes one new row.`;
    say`The index must stay sorted, so Hal ${() => three.insert(2, 'hal → 10')}goes between Gus and Ivy. But now ${() => three.as('full')}that page is too full.`;
    say`It ${() => {
      three.as('index');
      four = three.split(2);
    }}splits in two, and the front page ${() => {
      front.push('ivy');
      add(link(front.at('ivy'), four));
    }}gains a name.`;
    say`Every index ${() => focus(front, pages)}does that work again. So index ${() => {
      focus();
      users.at('name').as('index');
    }}the columns you search by, and leave the rest.`;
  },
);
