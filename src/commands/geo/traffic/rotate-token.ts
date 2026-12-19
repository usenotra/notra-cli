import { Flags } from '@oclif/core';
import { NotraCommand } from '../../../base-command';
import { sanitizeTerminalText } from '../../../utils/output';
import { confirmAction } from '../../../utils/confirm';
import { assertEnvFileWritable, geoTokenEnvFileFlag, GEO_TOKEN_ENV, saveGeoTokenToEnvFile } from '../../../utils/geo-token-env';
import { redactGeoToken } from '../../../utils/redact-geo-token';

export default class GeoTrafficRotateToken extends NotraCommand {
  static override description =
    'Invalidate all organization traffic tokens and issue a replacement.';

  static override flags = {
    project: Flags.string({ description: 'Bind the token to a GEO project ID.' }),
    yes: Flags.boolean({ char: 'y', description: 'Skip the confirmation prompt.' }),
    'show-token': Flags.boolean({
      description: 'Print the issued token. Treat output as a secret.',
    }),
    'save-env': geoTokenEnvFileFlag,
  };

  public async run(): Promise<void> {
    const { flags } = await this.parse(GeoTrafficRotateToken);
    const envFile = flags['save-env'];
    if (envFile !== undefined) await assertEnvFileWritable(envFile);
    const confirmed = await confirmAction(
      'Rotate the token and invalidate every existing traffic token in this organization?',
      { yes: flags.yes },
    );
    if (!confirmed) {
      if (this.emitJson()) this.printJson({ rotated: false });
      else this.log('Cancelled.');
      return;
    }
    const request = () => this.authenticatedApi().request('POST', '/v1/geo/ingest/rotate-token', {
      query: { projectId: flags.project },
    });

    if (envFile !== undefined) {
      const { readableByOthers } = await saveGeoTokenToEnvFile(envFile, request, {
        projectId: flags.project,
        rotated: true,
      });
      if (this.emitJson()) {
        this.printJson({ envFile, envName: GEO_TOKEN_ENV, readableByOthers });
        return;
      }
      this.printSuccess(`Traffic ingest token rotated and saved to ${sanitizeTerminalText(envFile)} as ${GEO_TOKEN_ENV}.`);
      if (readableByOthers) {
        this.logToStderr(`${sanitizeTerminalText(envFile)} is readable by other users on this machine. Run \`chmod 600\` on it to keep the token private.`);
      }
      return;
    }

    const response = await request();
    if (this.emitJson() || flags['show-token']) {
      this.printJson(flags['show-token'] ? response : redactGeoToken(response));
      return;
    }

    this.printSuccess('Traffic ingest token rotated. Token value hidden in interactive mode.');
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
