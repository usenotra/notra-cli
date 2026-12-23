import { Args, Flags } from '@oclif/core';
import { NotraCommand } from '../../../base-command';
import { ExitCode } from '../../../constants/exit';
import { getOperation, prepareOperation } from '../../../utils/api-command';
import { getOperationConfirmation } from '../../../utils/api-confirmation';
import { confirmAction } from '../../../utils/confirm';
import { pollJob } from '../../../utils/poll';
import { isRecord } from '../../../utils/records';
import { CLI } from '../../../utils/cli-command';

export default class GeoScansStart extends NotraCommand {
  static override description =
    'Start a GEO scan for a project, or rescan one prompt with --prompt. Limit it to some engines with --engine.';

  static override examples = [
    '<%= config.bin %> <%= command.id %> project_1 --yes --wait',
    '<%= config.bin %> <%= command.id %> project_1 --prompt prompt_1 --yes',
    '<%= config.bin %> <%= command.id %> project_1 --prompt prompt_1 --engine openai/chatgpt --yes --wait',
  ];

  static override args = {
    projectId: Args.string({ description: 'GEO project ID.', required: true }),
  };

  static override flags = {
    yes: Flags.boolean({ char: 'y', description: 'Confirm use of AI credits.' }),
    prompt: Flags.string({
      description: 'Rescan only this enabled tracked prompt ID. Costs less than a full scan.',
    }),
    engine: Flags.string({
      description:
        `Run only this answer engine ID, from \`${CLI} geo engines\`. Repeat for several. Omit to run every tracked engine.`,
      multiple: true,
    }),
    wait: Flags.boolean({ description: 'Wait for the scan to finish before returning.' }),
    'poll-interval': Flags.integer({
      description: 'Polling interval in seconds when --wait is set.',
      default: 3,
      min: 1,
    }),
    'timeout-mins': Flags.integer({
      description: 'Maximum time to wait for the scan in minutes.',
      default: 10,
      min: 1,
    }),
  };

  public async run(): Promise<void> {
    const { args, flags } = await this.parse(GeoScansStart);
    // An empty --prompt must not fall back to the pricier full scan.
    if (flags.prompt !== undefined && !flags.prompt.trim()) {
      this.error('--prompt must be a prompt ID.', { exit: ExitCode.Usage });
    }
    const engines = flags.engine?.map((engine) => engine.trim());
    if (engines?.some((engine) => !engine)) {
      this.error('--engine must be an engine ID.', { exit: ExitCode.Usage });
    }
    const operation = getOperation(flags.prompt ? 'createGeoPromptScan' : 'createGeoScan');
    const confirmed = await confirmAction(getOperationConfirmation(operation.operation)!, { yes: flags.yes });
    if (!confirmed) {
      this.error('Confirmation required. Re-run with --yes.', { exit: ExitCode.Usage });
    }
    const created = await this.authenticatedApi().request(
      'POST',
      prepareOperation(operation, { projectId: args.projectId, promptId: flags.prompt }, {}).path,
      engines?.length ? { body: { engines } } : {},
    );
    if (!flags.wait) {
      this.printJson(created);
      return;
    }
    const { scanId } = created as { scanId?: unknown };
    if (typeof scanId !== 'string') throw new Error('The scan response did not include a scan ID.');
    const path = prepareOperation(getOperation('getGeoScan'), { projectId: args.projectId, scanId }, {}).path;
    const scanStatus = (result: unknown): string => {
      const scan = isRecord(result) ? result.scan : undefined;
      if (!isRecord(scan) || typeof scan.status !== 'string') {
        throw new Error('The scan status response did not include a status.');
      }
      return scan.status;
    };
    const result = await pollJob({
      fetch: async (timeoutMs) => (await this.refreshedApi()).request('GET', path, { timeoutMs }),
      status: (current) => (scanStatus(current) === 'running' ? 'running' : scanStatus(current) === 'failed' ? 'failed' : 'completed'),
      describe: (current) => `Scan ${scanId}: ${scanStatus(current)}`,
      intervalMs: flags['poll-interval'] * 1000,
      timeoutMs: flags['timeout-mins'] * 60_000,
      timeoutMessage: () => `Scan polling timed out after ${flags['timeout-mins']} minutes.`,
    });
    this.printJson(result);
    if (scanStatus(result) === 'failed') process.exitCode = ExitCode.Generic;
  }
}
