import type { JSONSchema } from 'zod/v4/core';
import { Errors } from '../cli/core';
import { ExitCode } from '../constants/exit';
import type { FlagDefinition } from '../types/cli';
import { apiFlagName, getOperation, schemaFlag } from './api-command';
import { isRecord } from './records';

const changes = getOperation('updateNotificationSettings').schema.body!.properties!.changes as JSONSchema.JSONSchema;
const toggles = Object.entries(changes.properties ?? {});

// The API nests the toggles in `changes`; each one is a flag of its own here.
export const notificationFlags: Record<string, FlagDefinition> = Object.fromEntries(
  toggles.map(([name, schema]) => [apiFlagName(name), schemaFlag(schema, name)]),
);

export function foldNotificationFlags(body: Record<string, unknown>, flags: Record<string, unknown>): void {
  const merged = { ...(isRecord(body.changes) ? body.changes : {}) };
  for (const [name] of toggles) {
    const value = flags[apiFlagName(name)];
    if (value !== undefined) merged[name] = value;
  }
  if (body.changes === undefined || isRecord(body.changes)) body.changes = merged;
  if (Object.keys(merged).length === 0) {
    throw new Errors.CLIError('Provide at least one email to turn on or off, such as --no-daily-summary.', { exit: ExitCode.Usage });
  }
}
