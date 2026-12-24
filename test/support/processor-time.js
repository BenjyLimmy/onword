/** Milliseconds this process has worked, whatever else the machine does meanwhile. */
export const processorMs = () => process.cpuUsage().user / 1000;

/** The least time of a few runs: other work on the machine only ever adds to it. */
export function leastMs(runs, run) {
  const times = Array.from({ length: runs }, () => {
    const from = processorMs();
    run();
    return processorMs() - from;
  });
  return Math.min(...times);
}
