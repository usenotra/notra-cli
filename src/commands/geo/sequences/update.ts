import { Flags } from '@oclif/core';
import { createApiCommand } from '../../../cli/api-command';
import { nonEmptyBody, operationBodySchema } from '../../../schemas/api-command';

export default createApiCommand('updateGeoSequence', {
  description: 'Update a GEO prompt sequence. --steps replaces every step.',
  bodySchema: nonEmptyBody(operationBodySchema('updateGeoSequence')),
  flags: {
    'body-file': Flags.string({
      description: 'JSON request body file, or "-" for stdin. Cannot be combined with --name, --steps or --enabled.',
      exclusive: ['name', 'steps', 'enabled'],
    }),
  },
  flagAliases: { 'body-file': ['config-file'], steps: ['step'] },
});
