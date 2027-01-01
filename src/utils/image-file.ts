import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import { Errors } from '../cli/core';
import { ExitCode } from '../constants/exit';

export function readImageFile(path: string, maxBytes: number) {
  const stats = statSync(path, { throwIfNoEntry: false });
  if (!stats?.isFile()) throw usageError(`No image file at ${path}.`);
  if (stats.size === 0) throw usageError(`The image file ${path} is empty.`);
  if (stats.size > maxBytes) throw usageError(`The image file ${path} is larger than ${maxBytes / 1024 / 1024} MB.`);
  return { name: basename(path), bytes: readFileSync(path) };
}

function usageError(message: string) {
  return new Errors.CLIError(message, { exit: ExitCode.Usage });
}
