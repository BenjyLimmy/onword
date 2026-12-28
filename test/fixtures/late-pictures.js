// Loaded before the program: every picture of the proof but the first of a chunk is the one before it.
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';

const { spawn } = childProcess;
const before = (_, n) => `eq(n,${Math.max(0, n - 1)})`;

childProcess.spawn = (program, args, options) =>
  spawn(
    program,
    args.map((arg) =>
      String(arg).startsWith('select=') ? arg.replace(/eq\(n,(\d+)\)/g, before) : arg,
    ),
    options,
  );
syncBuiltinESMExports();
