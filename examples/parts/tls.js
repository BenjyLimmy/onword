// The map of machines becomes a sequence, the sequence a close-up, and the map returns.
import { ask, box, col, film, focus, icon, link, row, say, sequence, show, text } from 'onword';

export default film(
  'Why https needs a certificate',
  { colours: { open: 'blue', key: 'yellow', stranger: 'red', proven: 'green' } },
  () => {
    const browser = box('browser', { icon: 'browser' });
    const server = box('server', { icon: 'server' });
    const resolver = box('resolver', { icon: 'database' });
    const middle = box('in between', { icon: 'person', as: 'stranger' });
    const map = row(browser, middle, server);
    const lookup = link(browser, resolver);
    const wire = link(browser, middle, server);

    show(row(browser, server));
    say`You type ${() => browser.set({ sub: 'example.com' })}example.com and press enter. But machines are ${() => server.set({ sub: 'which number?' })}reached by number.`;
    say`So your browser asks ${() => show(col(resolver, row(browser, server)))}a resolver, a machine ${() => lookup.send('example.com?')}that looks names up. Back comes ${() => lookup.reply('104.20.23.154')}the address, ${() => server.set({ sub: '104.20.23.154' })}the server's number.`;
    say`Every message to it passes through ${() => show(map)}machines you do not own.`;
    say`Any of them could ${() => wire.send('password', { as: 'open' })}read your password on its way. Or they ${() => wire.reply('page', { as: 'stranger' })}change the page that comes back.`;
    ask`So why not encrypt it?`;

    const key = icon('key', { as: 'key' });
    const mine = box('secret', { size: 's' });
    const theirs = box('secret', { size: 's' });
    const honest = sequence([browser, middle, server]);
    let out;
    let back;
    say`Encrypting needs ${() => show(honest)}a key: a number both ends have, and nobody in between.`;
    say`Each end ${() => {
      browser.hold(mine);
      server.hold(theirs);
    }}invents a secret. From it, both ${() => {
      out = honest.message(browser, server, 'key share', { as: 'open' });
      back = honest.message(server, browser, 'key share', { as: 'open' });
    }}make a number and send it across: a key share.`;
    say`Each combines its secret with ${() => focus(mine, back, theirs, out)}the other's share. Both get ${() => {
      browser.hold(key, { from: mine, copy: true });
      server.hold(key, { from: theirs, copy: true });
    }}the same key.`;
    say`The one in between ${() => honest.note(middle, 'saw both shares')}saw both shares, yet ${() => middle.hold(icon('key', { as: 'key', state: 'no' }))}cannot work it out.`;
    ask`Then what is ${() => middle.mark()}the certificate for?`;

    const fooled = sequence([browser, middle, server]);
    say`Nothing in a key share ${() => {
      browser.drop();
      middle.drop();
      server.drop();
      show(fooled);
      fooled.message(browser, middle, 'key share', { as: 'open' });
    }}says who sent it. The one in between ${() => fooled.message(middle, browser, 'key share', { as: 'stranger' })}can answer instead.`;
    say`Your line is ${() => {
      browser.hold(icon('key', { as: 'key' }));
      middle.hold(icon('key', { as: 'key' }));
    }}perfectly private, with ${() => {
      focus(middle);
      middle.set({ sub: 'a stranger' });
    }}a stranger on the other end.`;

    const name = text('example.com');
    const pub = text('public key');
    const signed = text('signed by an authority');
    const cert = col(name, pub, signed, { label: 'certificate', gap: 'near' });
    const sig = box('signature');
    const papers = col(cert, sig);
    const proven = sequence([browser, middle, server]);
    proven.message(browser, server, 'key share', { as: 'open' });
    proven.message(server, browser, 'key share', { as: 'open' });
    say`So the server ${() => {
      browser.drop();
      middle.drop();
      show(proven);
      proven.message(server, browser, cert);
    }}sends one thing more, right behind its key share: a certificate.`;
    say`A certificate ${() => show(row(cert, server))}is a short document. It ties the name ${() => name.mark()}example.com to ${() => pub.as('open')}a public key, open to anyone. It is signed by ${() => {
      signed.mark();
      signed.as('open');
    }}a certificate authority your browser trusts.`;
    const priv = box('private key', { icon: 'key', size: 's' });
    say`The matching ${() => server.hold(priv)}private key never leaves the server. It ${() => show(row(papers, server))}signs this very conversation, so the signature fits no other one.`;
    say`A stranger can ${() => show(row(papers, middle))}copy the certificate, but cannot ${() => sig.set({ state: 'no' })}make that signature without the private key.`;
    say`${() => {
      sig.set({ state: 'plain' });
      show(row(browser, papers));
    }}The browser checks everything in turn: ${() => name.set({ state: 'ok' })}the name, ${() => signed.set({ state: 'ok' })}the authority, and at last ${() => sig.set({ state: 'ok' })}the signature.`;
    say`Only then does it ${() => {
      show(map);
      wire.send('request', { locked: true });
    }}send your request, locked.`;
    say`The machines ${() => focus(middle)}in between ${() => middle.set({ sub: 'sees noise' })}cannot read it, or change it unnoticed.`;
    say`Encryption ${() => wire.reply('page', { locked: true })}hides the conversation. The certificate ${() => server.set({ state: 'ok', sub: 'example.com' })}proves who it is with.`;
  },
);
