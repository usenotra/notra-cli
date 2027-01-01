import { Flags } from '@oclif/core';
import { NotraCommand } from '../base-command';
import { ExitCode } from '../constants/exit';
import { STREAM_TAIL_INDEX_HEADER } from '../constants/http';
import type { ApiCommandOptions } from '../types/api-command';
import type { ApiRequestOptions } from '../types/http';
import {
  getOperation,
  operationArgs,
  operationFlags,
  prepareOperation,
  readOperationBody,
} from '../utils/api-command';
import { operationBodySchema } from '../schemas/api-command';
import { getOperationConfirmation } from '../utils/api-confirmation';
import { confirmAction } from '../utils/confirm';
import { parseChatStream } from '../utils/chat-stream';
import { pollJob } from '../utils/poll';

export function createApiCommand(id: string, options: ApiCommandOptions = {}): typeof NotraCommand {
  const spec = getOperation(id);
  if (options.bodySchema && !spec.schema.body) throw new Error(`Operation ${id} has no request body to override.`);
  const definitions = operationFlags(spec);
  const bodyValidator = options.bodySchema ?? (spec.schema.body ? operationBodySchema(id) : undefined);
  const response = options.response ?? 'json';
  for (const [name, value] of Object.entries(options.defaults ?? {})) {
    const definition = definitions[name];
    if (!definition) throw new Error(`Unknown default flag for ${id}: ${name}`);
    definitions[name] = { ...definition, default: value };
  }
  Object.assign(definitions, options.flags);
  for (const [name, aliases] of Object.entries(options.flagAliases ?? {})) {
    const definition = definitions[name];
    if (!definition) throw new Error(`Unknown aliased flag for ${id}: ${name}`);
    definitions[name] = { ...definition, deprecatedAliases: aliases };
  }
  if (options.watch) {
    definitions.watch = Flags.boolean({ description: 'Poll until it is done or failed.' });
  }
  if (options.wait) {
    definitions.wait = options.wait.default === false
      ? Flags.boolean({ description: 'Wait until the queued job is done or failed.' })
      : Flags.boolean({
        default: true,
        allowNo: true,
        description: 'Wait until the queued job is done or failed. --no-wait prints the job right away.',
      });
  }
  if (options.watch || options.wait) {
    definitions['poll-interval'] = Flags.integer({ default: 3, min: 1, description: 'Seconds between polls.' });
    definitions['timeout-mins'] = Flags.integer({ default: 10, min: 1, description: 'Stop watching after this many minutes.' });
  }
  return class ApiCommand extends NotraCommand {
    static override description = options.description ?? spec.operation.summary;
    static override examples = options.examples;
    static override args = operationArgs(spec);
    static override flags = definitions;

    protected override requiresFreshAccessToken = !options.public;
    protected override usesNdjson = response === 'ndjson';

    public async run(): Promise<void> {
      const { args, flags } = await this.parse(ApiCommand);
      const body = options.form?.(flags)
        ?? (bodyValidator ? await readOperationBody(spec, flags, bodyValidator, options.body) : undefined);
      const prepared = prepareOperation(spec, args, flags, body);
      const confirmation = options.confirmMessage?.(args, flags, body) ?? getOperationConfirmation(spec.operation, options.confirm);
      if (confirmation) {
        const confirmed = await confirmAction(confirmation, { yes: flags.yes === true });
        if (!confirmed) {
          this.error('Confirmation required. Re-run with --yes.', { exit: options.confirmExitCode ?? ExitCode.Usage });
        }
      }
      const client = options.public
        ? this.api()
        : options.unscoped ? this.unscopedAuthenticatedApi() : this.authenticatedApi();
      const request = { ...prepared, timeoutMs: Number(flags.timeout) * 1000 };
      if (response === 'ndjson') {
        // Metadata a stream returns in headers goes to stderr, so stdout
        // stays one event per line.
        const printTailIndex = (headers: Headers) => {
          const tailIndex = headers.get(STREAM_TAIL_INDEX_HEADER);
          if (tailIndex !== null) this.logToStderr(JSON.stringify({ tailIndex: Number(tailIndex) }));
        };
        for await (const event of client.stream(spec.operation.method, prepared.path, request, printTailIndex)) {
          this.printJson(event);
        }
        return;
      }
      const pollClient = async () => options.public || options.unscoped ? client : this.refreshedApi();
      const poll = (
        method: typeof spec.operation.method,
        path: string,
        init: ApiRequestOptions,
        follow: NonNullable<ApiCommandOptions['watch']>,
      ) => pollJob({
        fetch: async (timeoutMs) => (await pollClient()).request(method, path, {
          ...init,
          timeoutMs: Math.min(init.timeoutMs ?? timeoutMs, timeoutMs),
        }),
        status: follow.status,
        describe: follow.describe,
        intervalMs: Number(flags['poll-interval']) * 1000,
        timeoutMs: Number(flags['timeout-mins']) * 60 * 1000,
      });
      const { watch, wait } = options;
      const following = watch && flags.watch ? watch : wait && flags.wait ? wait : undefined;
      let result = watch && flags.watch
        ? await poll(spec.operation.method, prepared.path, request, watch)
        : await client.request(spec.operation.method, prepared.path, request);
      if (wait && flags.wait && wait.status(result) === 'running') {
        if (!this.emitJson()) this.logToStderr(wait.describe(result));
        result = await poll('GET', wait.path(args, body, result), { timeoutMs: request.timeoutMs }, wait);
      }
      if (following && following.status(result) === 'failed') process.exitCode = ExitCode.Generic;
      const missing = options.notFound?.(result, args, flags);
      if (missing) this.error(missing, { exit: ExitCode.NotFound });
      const text = options.text?.(result, flags);
      if (text !== undefined) {
        this.log(text);
        return;
      }
      if (options.render && !this.emitJson()) {
        const rendered = options.render(result, flags);
        if (rendered !== undefined) this.log(rendered);
        if (following && following.status(result) === 'failed') {
          const message = options.renderError?.(result);
          if (message) this.error(message, { exit: ExitCode.Generic });
        }
        return;
      }
      if (options.json && !following) result = options.json(result);
      this.printJson(response === 'chat' && typeof result === 'string' ? parseChatStream(result) : result);
    }
  };
}
