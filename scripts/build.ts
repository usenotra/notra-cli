#!/usr/bin/env bun
import { Glob } from 'bun';
import { rm } from 'node:fs/promises';
import { relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CLI } from '../src/utils/cli-command';
import { commandHelp } from '../src/utils/command-help';

// dist/ is fully generated, so wipe it wholesale. `force: true` keeps fresh
// checkouts (where dist/ does not exist yet) from failing with ENOENT, and
// Bun.build recreates the directory via `outdir`.
await rm('dist', { recursive: true, force: true });

const sources = new Glob('commands/**/*.ts');
const entrypoints: string[] = [];
entrypoints.push(`${process.cwd()}/src/run.ts`);
for await (const file of sources.scan({ cwd: 'src', absolute: true })) {
  if (file.endsWith('.test.ts') || file.endsWith('.spec.ts')) continue;
  entrypoints.push(file);
}

const result = await Bun.build({
  entrypoints,
  root: './src',
  outdir: './dist',
  target: 'node',
  format: 'esm',
  splitting: true,
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

const help: Record<string, string> = {};
for (const file of entrypoints.slice(1)) {
  const name = relative('src/commands', file).slice(0, -3).split(sep).join(' ');
  const command = await import(pathToFileURL(file).href);
  help[name] = commandHelp(name, command.default).replaceAll(`\`${CLI} `, '`<%= config.bin %> ');
}
await Bun.write('dist/help.json', JSON.stringify(help));

console.log(`Built ${result.outputs.length + 1} files into dist/.`);
