import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { Errors } from '../cli/core';
import { ExitCode } from '../constants/exit';

export async function writeTextFileAtomically(filePath: URL, contents: string): Promise<void> {
  const temporary = new URL(filePath);
  temporary.pathname += `.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, contents, { flag: 'wx' });
    await rename(temporary, filePath);
  } finally {
    await rm(temporary, { force: true });
  }
}

export async function readTextFromFileOrStdin(
  filePath: string | undefined,
  stdinError: string,
): Promise<string> {
  if (filePath && filePath !== '-') {
    return readFile(filePath, 'utf8').catch((error: NodeJS.ErrnoException) => {
      const reason = error.code === 'ENOENT' ? 'there is no such file' : error.code === 'EISDIR' ? 'it is a folder' : error.message;
      throw new Errors.CLIError(`Could not read ${filePath}: ${reason}.`, { exit: ExitCode.Usage });
    });
  }
  if (process.stdin.isTTY) {
    throw new Errors.CLIError(stdinError, { exit: ExitCode.Usage });
  }
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  return data;
}

export async function readJsonFromFileOrStdin(
  filePath: string,
  stdinError: string,
): Promise<unknown> {
  const raw = await readTextFromFileOrStdin(filePath, stdinError);
  try {
    return JSON.parse(raw);
  } catch (error) {
    const source = filePath === '-' ? 'The input on stdin' : filePath;
    throw new Errors.CLIError(`${source} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`, { exit: ExitCode.Usage });
  }
}
