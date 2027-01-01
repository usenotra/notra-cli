import type { OpenApiOperation } from './openapi';
import type { JSONSchema } from 'zod/v4/core';
import type { ZodType } from 'zod';
import type { QueryValue } from './http';
import type { FlagDefinition } from './cli';

export type OperationRequestSchema = {
  parameters: Record<string, JSONSchema.JSONSchema>;
  body?: JSONSchema.JSONSchema;
};

export type ApiCommandOptions = {
  description?: string;
  examples?: readonly string[];
  defaults?: Record<string, QueryValue>;
  public?: boolean;
  // Skip the selected-workspace header, e.g. so a stale selection cannot block discovery.
  unscoped?: boolean;
  response?: 'json' | 'chat' | 'ndjson';
  // Ask before irreversible actions that are neither DELETE nor listed in
  // API_ACTION_CONFIRMATIONS; false skips the question for a DELETE that only
  // undoes something. Listed actions always ask.
  confirm?: boolean;
  // Confirmation prompt depending on parsed input; overrides the operation default.
  confirmMessage?: (args: Record<string, string | undefined>, flags: Record<string, unknown>, body: unknown) => string | undefined;
  // Exit code when confirmation is declined; defaults to Usage.
  confirmExitCode?: number;
  bodySchema?: ZodType;
  // Extra convenience flags; `body` folds them into the request body.
  flags?: Record<string, FlagDefinition>;
  // Old flag names that keep working, with a warning, keyed by the new flag.
  flagAliases?: Record<string, readonly string[]>;
  form?: (flags: Record<string, unknown>) => FormData | undefined;
  // Runs on the body from --body-file and field flags, before validation.
  body?: (body: Record<string, unknown>, flags: Record<string, unknown>) => void;
  // A message when the result means the entity does not exist; exits 5.
  notFound?: (result: unknown, args: Record<string, string | undefined>, flags: Record<string, unknown>) => string | undefined;
  // Text printed instead of JSON, e.g. a post's Markdown for --markdown.
  text?: (result: unknown, flags: Record<string, unknown>) => string | undefined;
  // Reshapes the JSON a command prints without --wait or --watch.
  json?: (result: unknown) => unknown;
  // Human-readable output for a terminal; JSON is printed otherwise.
  render?: (result: unknown, flags: Record<string, unknown>) => string | undefined;
  // Error printed after a rendered result fails while watching or waiting.
  renderError?: (result: unknown) => string | undefined;
  // Adds --watch: re-read until the result is completed or failed.
  watch?: {
    status: (result: unknown) => WatchStatus;
    describe: (result: unknown) => string;
  };
  // Adds --no-wait: by default, read `path` after the call until the job it
  // queued is completed or failed. `default: false` makes it an opt-in --wait.
  wait?: {
    default?: boolean;
    path: (args: Record<string, string | undefined>, body: unknown, result: unknown) => string;
    status: (result: unknown) => WatchStatus;
    describe: (result: unknown) => string;
  };
};

export type WatchStatus = 'completed' | 'failed' | 'running';

export type PreparedOperation = {
  path: string;
  query: Record<string, QueryValue>;
  headers: Record<string, string>;
  body?: unknown;
};

export type OperationWithSchema = {
  operation: OpenApiOperation;
  schema: OperationRequestSchema;
};
