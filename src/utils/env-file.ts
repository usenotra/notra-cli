import { readFile, writeFile } from 'node:fs/promises';

const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Sets one variable in a dotenv file: replaces its line when the file has one
 * (with or without `export`), otherwise appends it. Other lines stay as they
 * are. A new file is created readable by its owner only.
 */
export async function setEnvFileValue(filePath: string, name: string, value: string): Promise<void> {
  if (!ENV_NAME.test(name)) throw new Error(`Invalid environment variable name: ${name}`);
  if (/[\r\n]/.test(value)) throw new Error('Environment values cannot contain line breaks.');

  let current = '';
  try {
    current = await readFile(filePath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  const line = `${name}=${value}`;
  const pattern = new RegExp(`^(?:export\\s+)?${name}\\s*=`);
  const lines = current === '' ? [] : current.replace(/\r?\n$/, '').split(/\r?\n/);
  let replaced = false;
  const next = lines.map((existing) => {
    if (!pattern.test(existing)) return existing;
    replaced = true;
    return line;
  });
  if (!replaced) next.push(line);

  await writeFile(filePath, `${next.join('\n')}\n`, { mode: 0o600 });
}
