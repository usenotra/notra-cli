import { Args, Flags } from '@oclif/core';
import { NotraCommand } from '../../../base-command';
import { ExitCode } from '../../../constants/exit';
import { OPENAPI_REQUEST_SCHEMAS } from '../../../constants/openapi';
import { readJsonFromFileOrStdin } from '../../../utils/files';
import { isRecord } from '../../../utils/records';

export default class GeoSettingsUpdate extends NotraCommand {
  static override description = "Update a project's GEO settings. Omitted fields keep their stored values.";

  static override args = {
    projectId: Args.string({ description: 'GEO project ID.', required: true }),
  };

  static override flags = {
    'config-file': Flags.string({
      description: 'Read the settings to change from a JSON file (or "-" for stdin). List fields replace the whole list.',
      required: true,
    }),
  };

  public async run(): Promise<void> {
    const { args, flags } = await this.parse(GeoSettingsUpdate);
    const body = await readJsonFromFileOrStdin(
      flags['config-file'],
      'Expected GEO settings JSON via --config-file or piped on stdin.',
    );
    if (!isRecord(body) || Object.keys(body).length === 0) {
      this.error('Provide a JSON object with at least one setting to change.', { exit: ExitCode.Usage });
    }
    const client = this.geo();
    const path = `/v1/projects/${encodeURIComponent(args.projectId)}/geo/settings`;
    const required = OPENAPI_REQUEST_SCHEMAS.updateGeoSettings?.body?.required ?? [];
    const missing = required.filter((field) => body[field] === undefined);
    if (missing.length > 0) {
      const current = await client.request('GET', path);
      const settings = isRecord(current) && isRecord(current.settings) ? current.settings : {};
      const unavailable = missing.filter((field) => settings[field] === undefined);
      if (unavailable.length > 0) {
        this.error(`No stored values for required settings: ${unavailable.join(', ')}.`, { exit: ExitCode.Usage });
      }
      for (const field of missing) body[field] = settings[field];
    }
    const response = await client.request('PATCH', path, { body });

    this.printJson(response);
  }
}
