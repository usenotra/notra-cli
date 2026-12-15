import { Flags } from '@oclif/core';
import { NotraCommand } from '../../../base-command';
import { assertEnvFileWritable } from '../../../utils/env-file';
import { geoTokenEnvFileFlag, GEO_TOKEN_ENV, saveGeoTokenToEnvFile } from '../../../utils/geo-token-env';
import { redactGeoToken } from '../../../utils/redact-geo-token';

export default class GeoTrafficToken extends NotraCommand {
  static override description = 'Issue an AI traffic ingest token.';

  static override flags = {
    project: Flags.string({ description: 'Bind the token to a GEO project ID.' }),
    'show-token': Flags.boolean({
      description: 'Print the issued token. Treat output as a secret.',
    }),
    'env-file': geoTokenEnvFileFlag,
  };

  public async run(): Promise<void> {
    const { flags } = await this.parse(GeoTrafficToken);
    const envFile = flags['env-file'];
    if (envFile !== undefined) await assertEnvFileWritable(envFile);
    const response = await this.geo().request('POST', '/v1/geo/ingest/token', {
      query: { projectId: flags.project },
    });

    if (envFile !== undefined) {
      await saveGeoTokenToEnvFile(response, envFile, flags.project);
      if (this.emitJson()) {
        this.printJson({ envFile, envName: GEO_TOKEN_ENV });
        return;
      }
      this.printSuccess(`Traffic ingest token issued and saved to ${envFile} as ${GEO_TOKEN_ENV}.`);
      return;
    }

    if (this.emitJson() || flags['show-token']) {
      this.printJson(flags['show-token'] ? response : redactGeoToken(response));
      return;
    }

    this.printSuccess('Traffic ingest token issued. Token value hidden in interactive mode.');
    if (typeof response !== 'object' || response === null) return;

    const ingestUrl = Reflect.get(response, 'ingestUrl');
    if (typeof ingestUrl === 'string') this.log(`Ingest URL: ${ingestUrl}`);

    const snippets = Reflect.get(response, 'snippets');
    if (typeof snippets !== 'object' || snippets === null) return;
    for (const [framework, snippet] of Object.entries(snippets)) {
      if (typeof snippet === 'string') this.log(`\n${framework}:\n${snippet}`);
    }
  }
}
