import { Flags } from '@oclif/core';
import { NotraCommand } from '../../../base-command';

export default class GeoTrafficSetup extends NotraCommand {
  static override description = 'Get AI traffic ingest installation snippets.';

  static override flags = {
    'project-id': Flags.string({ description: "Use this project's web key instead of the oldest project's key." }),
  };

  public async run(): Promise<void> {
    const { flags } = await this.parse(GeoTrafficSetup);

    const response = await this.geo().request('GET', '/v1/geo/ingest/setup', {
      query: { projectId: flags['project-id'] },
    });

    if (this.emitJson()) {
      this.printJson(response);
      return;
    }

    this.printSuccess('Traffic ingest setup loaded.');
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
