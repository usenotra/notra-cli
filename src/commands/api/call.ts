import { Args, Flags } from '@oclif/core';
import { NotraCommand } from '../../base-command';
import { OPENAPI_OPERATIONS } from '../../constants/openapi';
import { ExitCode } from '../../constants/exit';
import { apiFlagName, getOperation, prepareOperation, schemaType } from '../../utils/api-command';
import { getOperationConfirmation } from '../../utils/api-confirmation';
import { confirmAction } from '../../utils/confirm';
import { readJsonFromFileOrStdin } from '../../utils/files';
import { parseKeyValuePairs } from '../../utils/key-value';
import { CLI } from '../../utils/cli-command';

export default class ApiCall extends NotraCommand {
  static override description = 'Call any endpoint by its OpenAPI operation ID.';
  static override examples = [
    '<%= config.bin %> api call getPublicApiStatus',
    '<%= config.bin %> api call getPost --param postId=post_123',
    '<%= config.bin %> api call listPosts --param limit=20 --param status=draft',
    '<%= config.bin %> api call createSkill --body-file ./skill.json',
  ];

  static override args = {
    operationId: Args.string({ description: 'OpenAPI operationId.', required: true }),
  };

  static override flags = {
    param: Flags.string({
      description: 'Path, query, or header parameter as NAME=VALUE. Repeatable.',
      multiple: true,
      default: [],
    }),
    'body-file': Flags.string({ description: 'JSON request body file, or "-" for stdin.' }),
    timeout: Flags.integer({ description: 'Request timeout in seconds.', min: 1, default: 30 }),
    yes: Flags.boolean({ char: 'y', description: 'Confirm destructive or billable operations without prompting.' }),
  };

  public async run(): Promise<void> {
    const { args, flags } = await this.parse(ApiCall);
    if (!OPENAPI_OPERATIONS.some((operation) => operation.id === args.operationId)) {
      this.error(`Unknown operation ${args.operationId}. Run \`${CLI} api operations\` to list IDs.`, {
        exit: ExitCode.Usage,
      });
    }
    const spec = getOperation(args.operationId);
    const { operation } = spec;
    const values = parseKeyValuePairs(flags.param);
    const declared = new Set<string>(operation.parameters.map((parameter) => parameter.name));
    const unknown = [...values.keys()].filter((name) => !declared.has(name));
    if (unknown.length > 0) {
      this.error(`Unknown parameter(s) for ${operation.id}: ${unknown.join(', ')}`, {
        exit: ExitCode.Usage,
      });
    }
    const missing = operation.parameters.find((parameter) => parameter.required && !values.has(parameter.name));
    if (missing) this.error(`Missing required parameter: ${missing.name}`, { exit: ExitCode.Usage });
    if (spec.schema.body?.required?.length && !flags['body-file']) {
      this.error(`${operation.id} requires --body-file.`, { exit: ExitCode.Usage });
    }
    if (!operation.hasBody && flags['body-file']) {
      this.error(`${operation.id} does not accept a request body.`, { exit: ExitCode.Usage });
    }
    const pathArgs = Object.fromEntries(operation.parameters.filter((parameter) => parameter.in === 'path')
      .map((parameter) => [parameter.name, values.get(parameter.name)?.[0]]));
    const queryFlags = Object.fromEntries(operation.parameters.filter((parameter) => parameter.in !== 'path' && values.has(parameter.name))
      .map((parameter) => {
        const items = values.get(parameter.name)!;
        const value = parameter.in === 'header'
          ? items[0]
          : items.length > 1 && schemaType(spec.schema.parameters[parameter.name] ?? {}) === 'string'
            ? items.join(',')
            : items.length === 1 ? items[0] : items;
        return [apiFlagName(parameter.name), value];
      }));
    const body = flags['body-file']
      ? await readJsonFromFileOrStdin(flags['body-file'], 'Expected a JSON request body.')
      : undefined;
    const prepared = prepareOperation(spec, pathArgs, queryFlags, body);
    const confirmation = getOperationConfirmation(operation);
    if (confirmation) {
      const confirmed = await confirmAction(confirmation, { yes: flags.yes });
      if (!confirmed) {
        this.error('Confirmation required. Re-run with --yes.', { exit: ExitCode.Usage });
      }
    }
    const result = await this.api().request(operation.method, prepared.path, {
      ...prepared,
      timeoutMs: flags.timeout * 1000,
    });
    this.printJson(result);
  }
}
