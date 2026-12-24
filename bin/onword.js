#!/usr/bin/env node
import { main } from '../src/cli/main.js';

const READER_GONE = 141; // as other programs end when `head` has read enough
process.stdout.on('error', (error) => {
  if (error.code !== 'EPIPE') throw error;
  process.exit(READER_GONE);
});

process.exit(await main(process.argv.slice(2)));
