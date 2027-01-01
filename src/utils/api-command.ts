import { Errors, Flags } from '../cli/core';
import { OPENAPI_OPERATIONS, OPENAPI_REQUEST_SCHEMAS } from '../constants/openapi';
import type { ArgDefinition, FlagDefinition } from '../types/cli';
import type { OperationWithSchema, PreparedOperation } from '../types/api-command';
import type { JSONSchema } from 'zod/v4/core';
import { fromJSONSchema, type ZodType } from 'zod';
import { parseApiRequest } from './parse-api-request';
import { readJsonFromFileOrStdin, readTextFromFileOrStdin } from './files';
import { ExitCode } from '../constants/exit';
import { isRecord } from './records';
import { IDEMPOTENCY_KEY_FLAG, IDEMPOTENCY_KEY_HEADER } from '../constants/http';

export function getOperation(id: string): OperationWithSchema {
  const operation = OPENAPI_OPERATIONS.find((candidate) => candidate.id === id);
  const schema = OPENAPI_REQUEST_SCHEMAS[id];
  if (!operation || !schema) throw new Error(`Unknown bundled operation: ${id}`);
  return { operation, schema };
}

export function apiFlagName(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

export function operationArgs(spec: OperationWithSchema): Record<string, ArgDefinition> {
  return Object.fromEntries(spec.operation.parameters.filter((parameter) => parameter.in === 'path')
    .map((parameter) => [parameter.name, {
      required: true,
      description: describe(spec.schema.parameters[parameter.name], parameter.name),
    }]));
}

export function operationFlags(spec: OperationWithSchema): Record<string, FlagDefinition> {
  const flags: Record<string, FlagDefinition> = {
    timeout: Flags.integer({ min: 1, default: 30, description: 'Request timeout in seconds.' }),
    yes: Flags.boolean({ char: 'y', description: 'Confirm destructive or billable actions.' }),
  };
  // Every POST takes the Idempotency-Key header, except feedback routes, which
  // have the key in the body. PUT, PATCH and DELETE are safe to repeat as is.
  if (takesIdempotencyKey(spec)) flags[IDEMPOTENCY_KEY_FLAG] = idempotencyKeyFlag;
  for (const parameter of spec.operation.parameters) {
    if (parameter.in === 'path') continue;
    const flag = schemaFlag(spec.schema.parameters[parameter.name] ?? {}, parameter.name);
    if (parameter.required) flag.required = true;
    flags[apiFlagName(parameter.name)] = flag;
  }
  if (spec.schema.body) {
    flags['body-file'] = Flags.string({ description: 'JSON request body file, or "-" for stdin. Field flags override it.' });
    for (const [name, schema] of Object.entries(spec.schema.body.properties ?? {})) {
      const flag = bodyFlagName(spec, name);
      flags[flag] = schemaFlag(schema, name);
      if (spec.schema.body.required?.includes(name)) {
        flags[flag]!.description = sentences(flags[flag]!.description, 'Required unless set in --body-file.');
      }
      if (['content', 'markdown', 'message'].includes(name)) {
        flags[`${flag}-file`] = Flags.string({ description: `Read ${name} from a UTF-8 file, or "-" for stdin.`, exclusive: [flag] });
        flags[flag]!.exclusive = [`${flag}-file`];
      }
    }
  }
  return flags;
}

function bodyFlagName(spec: OperationWithSchema, name: string): string {
  // `--version` prints the CLI version in every command, so it can't be a field.
  if (name === 'version') return 'item-version';
  // Updating a skill can rename it; its current name is already a positional argument.
  return spec.operation.parameters.some((parameter) => parameter.in === 'path' && parameter.name === name)
    ? `new-${apiFlagName(name)}` : apiFlagName(name);
}

export function schemaFlag(input: JSONSchema._JSONSchema, name: string): FlagDefinition {
  const schema = typeof input === 'boolean' ? {} : input;
  const type = schemaType(schema);
  const description = withChoices(describe(schema, name), schema);
  if (type === 'boolean') return Flags.boolean({ description, allowNo: true });
  if (type === 'integer') return Flags.integer({ description, min: schema.minimum, max: schema.maximum });
  if (type === 'array' && isRecord(schema.items) && schema.items.type === 'string') {
    return Flags.string({ description: sentences(description, 'Repeatable.'), multiple: true });
  }
  return Flags.string({ description: type === 'object' || type === 'array' ? sentences(description, 'Pass JSON.') : description });
}

// The API's own description, or the field name in words: projectId is "Project ID."
function describe(input: JSONSchema._JSONSchema | undefined, name: string): string {
  const schema = typeof input === 'object' ? input : {};
  const written = schema.description ?? schema.anyOf?.find((entry) => entry.description)?.description;
  if (written) return written;
  const words = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase()
    .replace(/\b(id|url|api|zdr)(s?)\b/g, (_, term: string, plural: string) => term.toUpperCase() + plural);
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
}

function sentences(first = '', second: string): string {
  return `${first}${/[.!?]$/.test(first) ? '' : '.'} ${second}`;
}

// Lists the accepted values in help unless the description already names them.
function withChoices(description: string, schema: JSONSchema.JSONSchema): string {
  const values = (schema.enum ?? schema.anyOf?.find((entry) => entry.enum)?.enum ?? []).filter((value) => value !== null);
  if (values.length < 2 || values.every((value) => description.includes(String(value)))) return description;
  return sentences(description, `One of: ${values.join(', ')}.`);
}

export function schemaType(schema: JSONSchema.JSONSchema): string | undefined {
  const type = Array.isArray(schema.type) ? schema.type.find((entry) => entry !== 'null') : schema.type;
  return type ?? schema.anyOf?.map(schemaType).find((entry) => entry !== 'null');
}

function allowsNull(schema: JSONSchema.JSONSchema): boolean {
  if (Array.isArray(schema.type)) return schema.type.includes('null');
  return schema.type === 'null' || (schema.anyOf ?? []).some((entry) => typeof entry !== 'boolean' && allowsNull(entry));
}

function parseSchemaValue(value: unknown, input: JSONSchema._JSONSchema): unknown {
  const schema = typeof input === 'boolean' ? {} : input;
  const type = schemaType(schema);
  if (Array.isArray(value)) return type === 'string' ? value.join(',') : value;
  if (typeof value !== 'string') return value;
  // `--stage null` clears a nullable field.
  if (value === 'null' && allowsNull(schema)) return null;
  if (type === 'number' || type === 'integer') return value.trim() ? Number(value) : value;
  if (type === 'boolean') return value === 'true' ? true : value === 'false' ? false : value;
  if (type === 'object' || type === 'array') {
    try { return JSON.parse(value); } catch { return value; }
  }
  return value;
}

export function prepareOperation(
  spec: OperationWithSchema,
  args: Record<string, string | undefined>,
  flags: Record<string, unknown>,
  body?: unknown,
): PreparedOperation {
  let path = spec.operation.path;
  const query: PreparedOperation['query'] = {};
  const headers: Record<string, string> = {};
  for (const parameter of spec.operation.parameters) {
    const value = parameter.in === 'path' ? args[parameter.name] : flags[apiFlagName(parameter.name)];
    if (value === undefined && !parameter.required) continue;
    const schema = spec.schema.parameters[parameter.name] ?? {};
    const validated = parseApiRequest(fromJSONSchema(schema), parseSchemaValue(value, schema), `Invalid ${parameter.name}`);
    if (parameter.in === 'path') path = path.replace(`{${parameter.name}}`, pathSegment(parameter.name, String(validated)));
    else if (parameter.in === 'header') headers[parameter.name] = String(validated);
    else query[parameter.name] = validated as PreparedOperation['query'][string];
  }
  const idempotencyKey = flags[IDEMPOTENCY_KEY_FLAG];
  if (idempotencyKey !== undefined && takesIdempotencyKey(spec)) {
    headers[IDEMPOTENCY_KEY_HEADER] = parseIdempotencyKey(String(idempotencyKey));
  }
  return { path, query, headers, body };
}

export const idempotencyKeyFlag = Flags.string({
  description: 'Unique key for this request, such as a UUID. Repeat it with the same arguments to retry within 24 hours without doing it twice.',
});

function takesIdempotencyKey({ operation, schema }: OperationWithSchema): boolean {
  return operation.method === 'POST' && schema.body?.properties?.idempotencyKey === undefined;
}

function parseIdempotencyKey(value: string): string {
  if (/^[!-~]{1,255}$/.test(value)) return value;
  throw new Errors.CLIError('--idempotency-key must be 1 to 255 visible ASCII characters without spaces.', { exit: ExitCode.Usage });
}

export async function readOperationBody(
  spec: OperationWithSchema,
  flags: Record<string, unknown>,
  validator: ZodType,
  prepare?: (body: Record<string, unknown>, flags: Record<string, unknown>) => void,
): Promise<unknown> {
  const body: unknown = flags['body-file']
    ? await readJsonFromFileOrStdin(String(flags['body-file']), 'Expected a JSON request body.') : {};
  if (!isRecord(body)) throw new Errors.CLIError('Request body must be a JSON object.', { exit: ExitCode.Usage });
  for (const [name, schema] of Object.entries(spec.schema.body?.properties ?? {})) {
    const flag = bodyFlagName(spec, name);
    if (flags[flag] !== undefined) body[name] = parseSchemaValue(flags[flag], schema);
    if (flags[`${flag}-file`] !== undefined) {
      body[name] = await readTextFromFileOrStdin(String(flags[`${flag}-file`]), `Expected ${name} content.`);
    }
  }
  prepare?.(body, flags);
  return parseApiRequest(validator, body, `Invalid ${spec.operation.id} request`);
}

// `.` and `..` survive encodeURIComponent and would move the request to
// another route, such as a parent resource's DELETE.
function pathSegment(name: string, value: string): string {
  if (value === '.' || value === '..') {
    throw new Errors.CLIError(`Invalid ${name}: "${value}" is not a valid path segment.`, { exit: ExitCode.Usage });
  }
  return encodeURIComponent(value);
}
