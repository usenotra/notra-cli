import { Args, Flags } from '@oclif/core';
import { NotraCommand } from '../../../base-command';
import { ExitCode } from '../../../constants/exit';
import { OPENAPI_REQUEST_SCHEMAS } from '../../../constants/openapi';
import { readJsonFromFileOrStdin } from '../../../utils/files';
import { isRecord } from '../../../utils/records';

export default class GeoSettingsUpdate extends NotraCommand {
  static override description = "Replace a project's GEO settings using a complete settings document.";

  static override args = {
    projectId: Args.string({ description: 'GEO project ID.', required: true }),
  };

  static override flags = {
    'config-file': Flags.string({
      description: 'Read the full settings body from a JSON file (or "-" for stdin).',
      required: true,
    }),
  };

  public async run(): Promise<void> {
    const { args, flags } = await this.parse(GeoSettingsUpdate);
    const body = await readJsonFromFileOrStdin(
      flags['config-file'],
      'Expected GEO settings JSON via --config-file or piped on stdin.',
    );
    if (!isRecord(body)) {
      this.error('Expected a JSON settings object.', { exit: ExitCode.Usage });
    }
    const required = OPENAPI_REQUEST_SCHEMAS.updateGeoSettings?.body?.required ?? [];
    const missing = required.filter((field) => body[field] === undefined);
    if (missing.length > 0) {
      this.error(`The API requires a complete settings document. Missing: ${missing.join(', ')}.`, { exit: ExitCode.Usage });
    }
    const response = await this.geo().request(
      'PATCH',
      `/v1/projects/${encodeURIComponent(args.projectId)}/geo/settings`,
      { body },
    );

    this.printJson(response);
  }
}
