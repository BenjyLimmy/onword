// A run with a stand-in for the browser: a program whose helper goes on writing when only the program is killed, and makes its folder again when that is gone.
//   node run-with-browser.js running    the run knows its browser
//   node run-with-browser.js starting   only playwright knows it yet, which ends it when the process ends
import { spawn } from 'node:child_process';
import path from 'node:path';
import { adopt, scratch } from '../../src/system/index.js';

const LATE_MS = 200; // so that what is removed too early is written again every time
/** Ends by itself after some seconds. */
const HELPER =
  'n=0; while [ $n -lt 100 ]; do mkdir -p "$0"; echo x > "$0/index"; n=$((n + 1)); sleep 0.02; done';

const profile = path.join(scratch(), 'browser');
const { pid } = spawn('sh', ['-c', `(${HELPER}) & wait`, profile], {
  detached: true,
  stdio: 'ignore',
});
console.log(pid);

function endBrowser() {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, LATE_MS);
  process.kill(-pid, 'SIGKILL');
}

if (process.argv[2] === 'starting') process.on('exit', endBrowser);
else adopt(pid);
setInterval(() => {}, 1000);
