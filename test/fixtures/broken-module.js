// The browser gets the file BROKEN_FILE of this program with BROKEN_LINE as its first line, as if somebody had just written it there.
import fs from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';

const { readFile } = fs;
fs.readFile = async (file, ...how) => {
  const body = await readFile(file, ...how);
  if (!String(file).endsWith(process.env.BROKEN_FILE)) return body;
  return `${process.env.BROKEN_LINE}\n${body}`;
};
syncBuiltinESMExports();
