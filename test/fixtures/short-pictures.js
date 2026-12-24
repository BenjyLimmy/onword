// Loaded before the program: the first pictures of the proof come out too short.
//   TEST_SHORT_PICTURES=<how many>   TEST_SHORT_FROM=ffmpeg|server
import childProcess from 'node:child_process';
import http from 'node:http';
import { syncBuiltinESMExports } from 'node:module';

const { spawn } = childProcess;
const { createServer } = http;
const NOTHING = ['-f', 'lavfi', '-i', 'nullsrc', '-frames:v', '0', '-f', 'null', '-'];
let left = Number(process.env.TEST_SHORT_PICTURES);

function isNextShort() {
  left -= 1;
  return left >= 0;
}

function shortFromFfmpeg(program, args, options) {
  const takesPictures = args.some((arg) => String(arg).startsWith('select='));
  return spawn(program, takesPictures && isNextShort() ? NOTHING : args, options);
}

const shortFromServer = (answer) =>
  createServer((request, response) => {
    if (request.url.includes('/extra/frame-') && isNextShort()) {
      const end = response.end.bind(response);
      response.end = (body) => end(body?.subarray(0, 1000));
    }
    return answer(request, response);
  });

if (process.env.TEST_SHORT_FROM === 'server') http.createServer = shortFromServer;
else childProcess.spawn = shortFromFfmpeg;
syncBuiltinESMExports();
