// Loaded before the program: the server of the page hangs up when a picture of the proof is asked for.
// Every browser has a server of its own; TEST_DEAF_SERVERS says how many of them, from the first on, do this.
import http from 'node:http';
import { syncBuiltinESMExports } from 'node:module';

const deafServers = Number(process.env.TEST_DEAF_SERVERS);
const { createServer } = http;
let servers = 0;

http.createServer = (answer) => {
  const isDeaf = servers < deafServers;
  servers += 1;
  return createServer((request, response) => {
    if (isDeaf && request.url.includes('/extra/frame-')) request.socket.destroy();
    else answer(request, response);
  });
};
syncBuiltinESMExports();
