import { code, film, say, show } from 'onword';

export default film('A slow loop', () => {
  const loop = 'for (const user of users) {\n  await save(user);\n}';
  const together = 'await Promise.all(\n  users.map((user) => save(user)),\n);';
  const file = code('js', loop);
  show(file);

  say`This loop ${() => file.mark('await')}waits for every single user.`;
  say`${() => file.to(together)}Now all of them are saved at once.`;
});
