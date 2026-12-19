import { Flags } from '@oclif/core';
import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('getGeoTrafficLog', {
  description: 'Get recent AI traffic events. --visitor-types and --categories take comma-separated lists.',
  flags: {
    'visitor-types': Flags.string({
      description: 'Visitor types to include. Repeat for several.',
      options: ['crawler', 'ai_referral'],
      multiple: true,
      delimiter: ',',
    }),
    categories: Flags.string({
      description: 'Traffic categories to include. Repeat for several.',
      options: ['training-crawler', 'search-index', 'assistant-browse'],
      multiple: true,
      delimiter: ',',
    }),
  },
});
