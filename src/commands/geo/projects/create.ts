import { Flags } from '@oclif/core';
import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('createProject', {
  description: 'Create a GEO project, or an analytics-only project with --analytics-only.',
  flags: {
    'website-url': Flags.string({
      description: 'With --analytics-only, the site to track. Links the brand identity on that host, or creates one.',
      dependsOn: ['analytics-only'],
    }),
  },
});
