import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { join } from 'node:path';
import { HAND_WRITTEN_COMMANDS, OPERATIONS_WITHOUT_COMMAND } from '../constants/api-coverage';
import { GEO_EXPORT_OPERATIONS } from '../constants/geo';
import { OPENAPI_OPERATIONS } from '../constants/openapi';

const root = join(import.meta.dir, '../commands');
const FACTORY = /\b(?:createApiCommand|workflowSaveCommand)\(\s*'(\w+)'/g;
const EXPORT_FACTORY = /\bcreateGeoExportCommand\(\s*'(\w+)'/g;

async function commandOperations() {
  const commands = new Map<string, string[]>();
  for await (const file of new Glob('**/*.ts').scan(root)) {
    const source = await Bun.file(join(root, file)).text();
    const name = file.replace(/\.ts$/, '').split('/').join(' ');
    commands.set(name, [
      ...[...source.matchAll(FACTORY)].map((match) => match[1]!),
      ...[...source.matchAll(EXPORT_FACTORY)].map((match) => GEO_EXPORT_OPERATIONS[match[1] as keyof typeof GEO_EXPORT_OPERATIONS]),
      ...(HAND_WRITTEN_COMMANDS[name] ?? []),
    ]);
  }
  return commands;
}

test('every API operation has a command or a written reason why not', async () => {
  const covered = new Set([...(await commandOperations()).values()].flat());
  const missing = OPENAPI_OPERATIONS
    .filter(({ id }) => !covered.has(id) && !(id in OPERATIONS_WITHOUT_COMMAND))
    .map(({ id, method, path }) => `${id} (${method} ${path})`);
  expect(missing, 'Add a command in src/commands or a reason in src/constants/api-coverage.ts').toEqual([]);
});

test('no reason is left for an operation that has a command or is gone', async () => {
  const covered = new Set([...(await commandOperations()).values()].flat());
  const known = new Set<string>(OPENAPI_OPERATIONS.map(({ id }) => id));
  const stale = Object.keys(OPERATIONS_WITHOUT_COMMAND).filter((id) => covered.has(id) || !known.has(id));
  expect(stale).toEqual([]);
});

test('hand-written commands really call the operations they are listed with', async () => {
  for (const [name, ids] of Object.entries(HAND_WRITTEN_COMMANDS)) {
    const source = (await Bun.file(join(root, `${name.split(' ').join('/')}.ts`)).text()).replace(/\$\{[^}]*\}/g, '{}');
    for (const id of ids) {
      const operation = OPENAPI_OPERATIONS.find((candidate) => candidate.id === id);
      expect(operation, `${id} is not in the API`).toBeDefined();
      const path = operation!.path.replace(/\{[^}]*\}/g, '{}');
      const calls = source.includes(`'${id}'`) || source.includes(`'${path}'`) || source.includes(`\`${path}\``);
      expect(calls, `${name} does not call ${id}`).toBe(true);
    }
  }
});

// run.ts answers these anywhere in the arguments, so a field with the same
// name would print the version or the help and exit 0 without doing anything.
test('no command has a flag the dispatcher takes first', async () => {
  for await (const file of new Glob('**/*.ts').scan(root)) {
    const { default: command } = await import(join(root, file)) as { default: { flags?: Record<string, { char?: string }> } };
    for (const [name, { char }] of Object.entries(command.flags ?? {})) {
      expect(['version', 'help'], `${file} --${name}`).not.toContain(name);
      expect(['v', 'h'], `${file} -${char}`).not.toContain(char);
    }
  }
});
