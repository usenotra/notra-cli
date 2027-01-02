import { Flags } from '@oclif/core';
import { NotraCommand } from '../base-command';
import { ExitCode } from '../constants/exit';
import { IDEMPOTENCY_KEY_FLAG } from '../constants/http';
import { nonEmptyBody, operationBodySchema } from '../schemas/api-command';
import { getOperation, idempotencyKeyFlag, operationArgs, prepareOperation } from '../utils/api-command';
import { getOperationConfirmation } from '../utils/api-confirmation';
import { CLI } from '../utils/cli-command';
import { confirmAction } from '../utils/confirm';
import { readJsonFromFileOrStdin } from '../utils/files';
import { parseApiRequest } from '../utils/parse-api-request';
import { isRecord } from '../utils/records';

export function workflowSaveCommand(id: 'createAutopilotWorkflow' | 'updateAutopilotWorkflow') {
  const spec = getOperation(id);
  const editing = id === 'updateAutopilotWorkflow';
  const definition = operationBodySchema(id);
  const action = editing
    ? 'Edit the saved definition. Omitted fields are kept; supplied nodes or edges replace the entire list.'
    : 'Create a workflow from a JSON definition with name, nodes and edges.';

  return class WorkflowSave extends NotraCommand {
    static override description = `${action} See \`${CLI} autopilot workflows steps\` for step settings. Saving switches the workflow off for dashboard review.`;
    static override args = operationArgs(spec);
    static override flags = {
      'body-file': Flags.string({ required: true, description: 'Workflow definition JSON file, or "-" for stdin.' }),
      'project-id': Flags.string({ description: `Project ID from \`${CLI} geo projects list\`. Required with several Autopilots.` }),
      ...(editing ? {} : { [IDEMPOTENCY_KEY_FLAG]: idempotencyKeyFlag }),
      timeout: Flags.integer({ default: 30, min: 1, description: 'Request timeout in seconds.' }),
      yes: Flags.boolean({ char: 'y', description: 'Confirm saving the workflow switched off.' }),
    };

    public async run(): Promise<void> {
      const { args, flags } = await this.parse(WorkflowSave);
      const { path, query, headers } = prepareOperation(spec, args, flags);
      const input = await readJsonFromFileOrStdin(flags['body-file'], 'Expected a JSON workflow definition.');
      const label = 'Invalid workflow definition';
      const changes = parseApiRequest(editing ? nonEmptyBody(definition.partial()) : definition, input, label);
      const canPrompt = process.stdin.isTTY && !this.emitJson();
      if (!flags.yes && (!canPrompt || !await confirmAction(getOperationConfirmation(spec.operation)!))) {
        this.error('Confirmation required. Re-run with --yes.', { exit: ExitCode.Usage });
      }
      const client = this.authenticatedApi();
      const options = { query, headers, timeoutMs: flags.timeout * 1000 };
      let body = changes;
      if (editing) {
        const saved = await client.request('GET', path, options);
        if (!isRecord(saved) || !isRecord(saved.definition)) throw new Error('Missing saved workflow definition.');
        body = parseApiRequest(definition, { ...saved.definition, ...changes }, label);
      }
      const result = await client.request(spec.operation.method, path, { ...options, body });
      this.printJson(result);
      this.logToStderr('The workflow is off until an owner or admin turns it on in the dashboard.');
    }
  };
}
