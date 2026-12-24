import { film, say, sequence, show } from 'onword';

export default film('A handshake', () => {
  const talk = sequence(['you', 'server']);
  show(talk);

  say`You ${() => talk.message('you', 'server', 'SYN')}say hello to the server and wait for an answer.`;
  say`The server ${() => talk.message('server', 'you', 'SYN, ACK')}says hello as well.`;
  say`One more message ${() => talk.message('you', 'server', 'ACK')}opens the connection.`;
});
