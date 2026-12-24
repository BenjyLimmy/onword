// What HTTPS protects, and what it does not.
//
// The viewer can say afterwards: the lock seals the way between my browser and the site named in the address bar.
// Nobody on the way can read or change what I send. They still see which site, when, and about how much.
// Who is behind that name, the lock does not say.
//
// Where the claims come from:
//   read and changed without a lock    RFC 3552, sections 3.2 (passive attacks) and 3.3 (active attacks)
//   a key nobody else knows, sealed,
//   a change is noticed                RFC 8446 (TLS 1.3), section 1; section 5.2 (what fails to open ends the connection)
//   the name usually goes in the open  RFC 9849 (Encrypted Client Hello), section 1; RFC 9076 (DNS privacy), section 5.1
//   when, and about how much           RFC 8446, section 1 and appendix E.3
//   page, input and answer are sealed  RFC 9110 (HTTP), section 4.2.2
//   a lock is for a name, not honesty  CA/Browser Forum, Baseline Requirements 3.2.2.4 and EV Guidelines, "Excluded Purposes"
import { add, all, ask, box, col, film, icon, link, list, pause, row, say, show } from 'onword';

const colours = { sealed: 'blue', seen: 'yellow', bad: 'red' };

export default film('What does the lock protect?', { colours }, () => {
  const browser = box('browser', { icon: 'unlock', sub: 'bank.example' });
  const wifi = box('open Wi-Fi', { icon: 'globe' });
  const bank = box('your bank', { icon: 'house', sub: 'bank.example' });
  const stranger = box('a stranger', { icon: 'eye' });
  const seen = list([], { label: 'the stranger sees', capacity: 3 });
  const hidden = list([], { label: 'stays sealed', capacity: 3 });
  const thief = box("a thief's copy", { icon: 'house', sub: 'bamk.example' });

  const up = link(browser, wifi);
  const out = link(wifi, bank);
  const copy = link(wifi, stranger);
  const left = col(browser);
  const middle = col();
  const right = col();
  const keys = [icon('key'), icon('key')];
  const newKeys = [icon('key'), icon('key')]; // one pair for each site
  const order = '20 to 17';
  const noise = 'x9 f2 k7';

  // 1. Without a lock
  show(row(left, middle, right));
  say`You sit in a café ${() => {
    middle.add(wifi);
    add(up);
  }}with open Wi-Fi, and ${() => {
    right.add(bank);
    add(out);
    up.send(order);
    out.send(order);
  }}tell your bank to send 20 to account 17.`;
  say`On the same Wi-Fi ${() => {
    middle.add(stranger);
    add(copy);
  }}sits a stranger.`;
  say`There is no lock yet, so they ${() => {
    left.add(seen);
    copy.send(order, { as: 'seen' });
    seen.push(order, { as: 'seen' });
  }}can read every word.`;
  say`They can even step in between, ${() => out.send('20 to 66', { as: 'bad' })}and turn account 17 into 66.`;

  // 2. With the lock
  ask`And what does ${() => browser.mark('icon')}the lock change?`;
  say`Now your browser and the bank first ${() => {
    browser.set({ icon: 'lock' });
    browser.hold(keys[0]);
    bank.hold(keys[1]);
  }}agree on a key that nobody else knows.`;
  say`The same order ${() => {
    up.send(order, { as: 'sealed', locked: true });
    out.send(order, { as: 'sealed', locked: true });
  }}now travels sealed.`;
  say`The stranger still gets a copy, ${() => {
    copy.send(noise, { as: 'sealed' });
    seen.to([noise], { as: 'sealed' });
  }}but without the key it is only noise.`;
  say`And if they change it, ${() => {
    out.send('x9 f2 k8', { as: 'bad' });
    bank.set({ state: 'no' });
  }}the bank notices, and refuses it.`;

  // 3. What can still be seen
  ask`So the stranger ${() => {
    bank.set({ state: null });
    stranger.mark();
  }}learns nothing at all?`;
  say`Not quite. Usually the name of the site ${() => {
    up.send('bank.example', { as: 'seen' });
    copy.send('bank.example', { as: 'seen' });
    seen.to(['bank.example'], { as: 'seen' });
  }}still goes out in the open.`;
  say`They also see ${() => seen.push('at 21:40', { as: 'seen' })}when you visit it.`;
  say`And they see ${() => seen.push('about 3 KB', { as: 'seen' })}roughly how much goes back and forth.`;
  say`But which page you open ${() => {
    right.add(hidden);
    hidden.push('which page', { as: 'sealed' });
  }}stays sealed.`;
  say`So does ${() => hidden.push('what you type', { as: 'sealed' })}what you type.`;
  say`And so does ${() => hidden.push('what comes back', { as: 'sealed' })}what comes back.`;

  // 4. Who is at the other end
  ask`Then a site with a lock ${() => browser.mark('icon')}is safe?`;
  say`The lock only proves that you are talking to ${() => browser.mark('bank.example')}the name in the address bar.`;
  say`Now a link in a mail takes you ${() => {
    right.swap(bank, thief);
    out.swap(bank, thief);
    browser.drop(keys[0]);
    browser.set({ icon: 'unlock', sub: 'bamk.example' });
  }}to a thief's copy of that page.`;
  say`Whoever owns a name can get a lock for it, ${() => {
    browser.set({ icon: 'lock' });
    seen.at(1).to('bamk.example');
    browser.hold(newKeys[0]);
    thief.hold(newKeys[1]);
  }}and so can the thief.`;
  say`You type your password, ${() => {
    up.send('maple', { as: 'sealed', locked: true });
    out.send('maple', { as: 'sealed', locked: true });
  }}and it travels sealed, as before.`;
  say`The stranger ${() => hidden.mark('what you type')}still cannot read it.`;
  say`But the thief is at the other end, has the key, ${() => thief.hold(box('maple', { as: 'bad' }))}and reads your password.`;
  pause(1);
  say`So the lock protects ${() => all(up, out).as('sealed')}the way there. It does not say who waits at its end.`;
  say`That is why you read ${() => browser.mark('bamk.example', { hold: true })}the name before you type.`;
});
