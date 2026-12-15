import { Flags } from '@oclif/core';
import { NotraCommand } from '../../../base-command';

export default class GeoProjectsCreate extends NotraCommand {
  static override description = 'Create a GEO project, or an analytics-only project with --analytics-only.';

  static override flags = {
    name: Flags.string({ description: 'Project name.', required: true }),
    'brand-settings-id': Flags.string({ description: 'Brand identity ID to link.', exclusive: ['website-url'] }),
    'analytics-only': Flags.boolean({
      description: 'Save the project for website, AI traffic and MCP analytics only, without the website analysis. Needs no GEO plan.',
    }),
    'website-url': Flags.string({
      description: 'With --analytics-only, the site to track. Links the brand identity on that host, or creates one.',
      dependsOn: ['analytics-only'],
    }),
  };

  public async run(): Promise<void> {
    const { flags } = await this.parse(GeoProjectsCreate);
    const response = await this.geo().request('POST', '/v1/projects', {
      body: {
        name: flags.name,
        ...(flags['brand-settings-id'] === undefined
          ? {}
          : { brandSettingsId: flags['brand-settings-id'] }),
        ...(flags['analytics-only'] ? { analyticsOnly: true } : {}),
        ...(flags['website-url'] === undefined ? {} : { websiteUrl: flags['website-url'] }),
      },
    });

    this.printJson(response);
  }
}
