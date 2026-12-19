import { Flags } from '@oclif/core';
import { NotraCommand } from '../../../base-command';
import { sanitizeTerminalText } from '../../../utils/output';
import { isRecord } from '../../../utils/records';

export default class GeoTrafficSetup extends NotraCommand {
  static override description = 'Get AI traffic ingest installation snippets.';

  static override flags = {
    'project-id': Flags.string({ description: "Use this project's web key instead of the oldest project's key." }),
  };

  public async run(): Promise<void> {
    const { flags } = await this.parse(GeoTrafficSetup);

    const response = await this.authenticatedApi().request('GET', '/v1/geo/ingest/setup', {
      query: { projectId: flags['project-id'] },
    });

    if (this.emitJson()) {
      this.printJson(response);
      return;
    }

    this.printSuccess('Traffic ingest setup loaded.');
    if (!isRecord(response)) return;

    const { ingestUrl, snippets, webKey, webSnippet } = response;
    if (typeof ingestUrl === 'string') this.log(sanitizeTerminalText(`Ingest URL: ${ingestUrl}`));
    if (isRecord(snippets)) {
      for (const [framework, snippet] of Object.entries(snippets)) {
        if (typeof snippet === 'string') this.log(sanitizeTerminalText(`\n${framework}:\n${snippet}`));
      }
    }
    if (typeof webKey === 'string') this.log(sanitizeTerminalText(`\nPublic website analytics key: ${webKey}`));
    if (typeof webSnippet === 'string') this.log(sanitizeTerminalText(`\nWebsite analytics installation:\n${webSnippet}`));
  }
}
