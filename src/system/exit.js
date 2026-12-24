// What this run leaves behind when it ends, however it ends.
const cleaners = [];

/** Runs `clean` when the run ends; what was given first runs first. */
export const atExit = (clean) => {
  cleaners.push(clean);
};

function end() {
  for (const clean of cleaners) clean();
}

const SIGNALS = { SIGINT: 2, SIGTERM: 15, SIGHUP: 1 };
process.on('exit', end);
for (const [signal, number] of Object.entries(SIGNALS)) {
  process.on(signal, () => {
    process.exitCode = 128 + number;
    end();
    process.exit(128 + number);
  });
}
