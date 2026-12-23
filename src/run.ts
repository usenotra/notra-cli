#!/usr/bin/env node

import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import * as nodeModule from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Command, Errors } from './cli/core';
import { VERSION } from './constants/version';
import { isCommandTopic, resolveCommand } from './utils/command-resolution';
import { CLI } from './utils/cli-command';

// Reuse V8 bytecode for the bundled command chunks across runs (Node 22.1+).
// Must run before the command module below is imported.
nodeModule.enableCompileCache?.();

const root = dirname(fileURLToPath(import.meta.url));
const commandsRoot = join(root, 'commands');
const argv = process.argv.slice(2);

if (argv.includes('--version') || argv.includes('-v')) {
  console.log(VERSION);
  process.exit(0);
}

const helpIndex = argv.findIndex((value) => value === '--help' || value === '-h');
const lookup = helpIndex === -1 ? argv : argv.slice(0, helpIndex);
const resolved = resolveCommand(lookup, commandsRoot, extension());

if (!resolved) {
  const topic = lookup.filter((value) => !value.startsWith('-')).join(' ');
  if (lookup.length === 0 || (helpIndex !== -1 && isCommandTopic(topic) && await hasTopic(topic))) {
    await printTopicHelp(topic);
    process.exit(0);
  }
  const attempted = topic || lookup[0] || '';
  const suggestion = await suggestCommand(attempted);
  if (argv.includes('--json')) {
    console.log(JSON.stringify({
      error: `Unknown command: ${attempted}`,
      suggestion: suggestion ?? null,
    }));
  } else {
    console.error(`Unknown command: ${attempted}`);
    if (suggestion) console.error(`Did you mean \`${CLI} ${suggestion}\`?`);
    else console.error(`Run \`${CLI} --help\` to list commands.`);
  }
  process.exit(2);
}

const module = await import(pathToFileURL(resolved.file).href) as { default: typeof Command };
const CommandClass = module.default;
if (helpIndex !== -1) {
  printCommandHelp(resolved.name, CommandClass);
  process.exit(0);
}

const commandIndices = new Set(resolved.commandIndices);
const commandArgv = argv.filter((_, index) => !commandIndices.has(index));
const command = Reflect.construct(CommandClass, [commandArgv]) as Command;
try {
  await command.init();
  await command.run();
} catch (error) {
  try {
    await command.catch(error);
  } catch (unhandled) {
    const message = unhandled instanceof Error ? unhandled.message : String(unhandled);
    const exit = unhandled instanceof Errors.CLIError ? unhandled.oclif.exit : 1;
    console.error(message);
    process.exit(exit);
  }
}

function extension(): '.ts' | '.js' {
  return import.meta.url.endsWith('.ts') ? '.ts' : '.js';
}

async function hasTopic(topic: string): Promise<boolean> {
  if (!isCommandTopic(topic)) return false;
  return existsSync(join(commandsRoot, ...topic.split(' ')));
}

async function printTopicHelp(topic: string): Promise<void> {
  const entries = await readdir(join(commandsRoot, ...topic.split(' ')), { withFileTypes: true });
  const prefix = topic ? `${topic} ` : '';
  const children = new Map<string, boolean>();
  const suffix = extension();
  for (const entry of entries) {
    if (entry.isDirectory()) {
      children.set(entry.name, true);
    } else if (entry.name.endsWith(suffix)) {
      const name = entry.name.slice(0, -suffix.length);
      if (!children.has(name)) children.set(name, false);
    }
  }
  const commands = [...children].sort(([left], [right]) => left.localeCompare(right))
    .map(([name, nested]) => `${prefix}${name}${nested ? ' <command>' : ''}`);
  console.log(topic ? `Usage: ${CLI} ${topic} <command> [flags]\n` : `Usage: ${CLI} <command> [flags]\n`);
  console.log('Commands:');
  for (const command of commands) console.log(`  ${command}`);
  console.log('\nGlobal flags:');
  console.log('  --api-key <value>          Override the configured API key');
  console.log('  --base-url <value>         Override the API base URL');
  console.log('  --org <id|slug>            Workspace for an account API key (alias: --organization-id)');
  console.log('  --json                     Print machine-readable JSON');
  console.log('  --help, -h                 Show help');
  console.log('  --version, -v              Show version');
}

async function suggestCommand(attempted: string): Promise<string | undefined> {
  if (!attempted) return undefined;
  const commands = (await commandFiles(commandsRoot)).map((file) =>
    relative(commandsRoot, file).replace(/\.(?:js|ts)$/, '').split('/').join(' '),
  );
  const ranked = commands
    .map((command) => ({ command, distance: editDistance(attempted, command) }))
    .sort((a, b) => a.distance - b.distance);
  const best = ranked[0];
  return best && best.distance <= Math.max(2, Math.floor(attempted.length / 3))
    ? best.command
    : undefined;
}

function editDistance(left: string, right: string): number {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= right.length; column += 1) {
      current[column] = Math.min(
        (current[column - 1] ?? 0) + 1,
        (previous[column] ?? 0) + 1,
        (previous[column - 1] ?? 0) + (left[row - 1] === right[column - 1] ? 0 : 1),
      );
    }
    previous.splice(0, previous.length, ...current);
  }
  return previous[right.length] ?? right.length;
}

function printCommandHelp(name: string, command: typeof Command): void {
  const args = Object.entries(command.args ?? {});
  const baseFlags = (Object.getPrototypeOf(command) as typeof Command).baseFlags ?? {};
  const flags = { ...baseFlags, ...(command.flags ?? {}) };
  const usageArgs = args.map(([arg, definition]) => definition.required ? `<${arg}>` : `[${arg}]`).join(' ');
  console.log(`Usage: ${CLI} ${name}${usageArgs ? ` ${usageArgs}` : ''} [flags]\n`);
  if (command.description) console.log(`${command.description}\n`);
  if (args.length > 0) {
    console.log('Arguments:');
    for (const [arg, definition] of args) console.log(`  ${arg.padEnd(20)} ${definition.description ?? ''}`);
    console.log();
  }
  if (Object.keys(flags).length > 0) {
    console.log('Flags:');
    for (const [flag, definition] of Object.entries(flags)) {
      if (definition.hidden) continue;
      const short = definition.char ? `-${definition.char}, ` : '    ';
      const value = definition.kind === 'boolean' ? '' : ` ${definition.helpValue ?? '<value>'}`;
      console.log(`${`  ${short}--${flag}${value}`.padEnd(31)} ${definition.description ?? ''}`);
    }
  }
  if (command.examples?.length) {
    console.log('\nExamples:');
    for (const example of command.examples) {
      const rendered = example
        .replaceAll('<%= config.bin %>', CLI)
        .replaceAll('<%= command.id %>', name);
      console.log(`  ${rendered}`);
    }
  }
}

async function commandFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory() ? commandFiles(path) : [path];
  }));
  return files.flat().filter((file) => file.endsWith(extension()));
}
