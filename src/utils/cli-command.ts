import { fileURLToPath } from 'node:url';

// What the person can type to run this CLI again. Only a global install puts
// `notra` on their PATH; one-off runners live in their own cache folders.
export function cliCommand(entry: string, env: { npm_command?: string; npm_config_user_agent?: string }): string {
  const folders = entry.split(/[\\/]/);
  const exec = env.npm_command === 'exec';
  // bunx also sets npm_command=exec, so its user agent tells it apart from npx.
  const bunExec = exec && env.npm_config_user_agent?.startsWith('bun/');
  if (bunExec || folders.some((folder) => /^\.?bunx-/.test(folder))) return 'bunx notra';
  if (folders.includes('dlx') && folders.includes('pnpm')) return 'pnpm dlx notra';
  if (folders.some((folder) => folder.startsWith('dlx-'))) return 'yarn dlx notra';
  // npm sets npm_command=exec for `npx` and `npm exec`, local installs included.
  if (folders.includes('_npx') || exec) return 'npx notra';
  return 'notra';
}

export const CLI = cliCommand(fileURLToPath(import.meta.url), process.env);
