#!/usr/bin/env node

import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import * as nodeModule from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Command, Errors } from './cli/core';
import { VERSION } from './constants/version';
import { commandCandidates, hasVersionFlag, isCommandTopic, resolveCommand } from './utils/command-resolution';
import { commandHelp } from './utils/command-help';
import { CLI } from './utils/cli-command';
import { editDistance } from './utils/edit-distance';

// Reuse V8 bytecode for the bundled command chunks across runs (Node 22.1+).
// Must run before the command module below is imported.
nodeModule.enableCompileCache?.();

const root = dirname(fileURLToPath(import.meta.url));
const commandsRoot = join(root, 'commands');
const argv = process.argv.slice(2);

const checkVersion = argv.includes('--version') || argv.includes('-v');
if (checkVersion && argv.length === 1) printVersion();
const helpIndex = argv.findIndex((value) => value === '--help' || value === '-h');
const lookup = helpIndex === -1 ? argv : argv.slice(0, helpIndex);
const resolved = resolveCommand(lookup, commandsRoot, extension());

if (!resolved) {
  const topic = commandCandidates(lookup).map(({ value }) => value).join(' ');
  const knownTopic = isCommandTopic(topic) && (!topic || existsSync(join(commandsRoot, ...topic.split(' '))));
  if (knownTopic && checkVersion && hasVersionFlag(argv)) printVersion();
  if (knownTopic && (helpIndex !== -1 || topic === lookup.join(' '))) {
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

if (helpIndex !== -1 && !checkVersion && extension() === '.js') {
  const help = JSON.parse(await readFile(join(root, 'help.json'), 'utf8'));
  console.log(help[resolved.name].replaceAll('<%= config.bin %>', CLI));
  process.exit(0);
}

const commandClass: typeof Command = (await import(pathToFileURL(resolved.file).href)).default;
const commandIndices = new Set(resolved.commandIndices);
const commandArgv = argv.filter((_, index) => !commandIndices.has(index));
if (checkVersion && hasVersionFlag(commandArgv, commandClass)) printVersion();
if (helpIndex !== -1) {
  console.log(commandHelp(resolved.name, commandClass).replaceAll('<%= config.bin %>', CLI));
  process.exit(0);
}

const command = Reflect.construct(commandClass, [commandArgv]) as Command;
try {
  await command.init();
  await command.run();
} catch (error) {
  // Ctrl+C at a question is a choice, not a failure to explain.
  if (error instanceof Error && error.name === 'ExitPromptError') process.exit(130);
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

function printVersion(): never {
  console.log(VERSION);
  process.exit(0);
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
  if (!topic || topic === 'posts') {
    console.log(`Write from GitHub: ${CLI} posts generate --content-type blog_post --brief "What shipped" --wait`);
    console.log(`Write from Linear: ${CLI} posts generate --content-type blog_post --linear-integration LINEAR_ID --data-points '{"includeLinearData":true}' --wait`);
    console.log(`Use your own text: ${CLI} posts create --help\n`);
  }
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

async function commandFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory() ? commandFiles(path) : [path];
  }));
  return files.flat().filter((file) => file.endsWith(extension()));
}
