import { createApiCommand } from '../../../cli/api-command';
import { nonEmptyBody, operationBodySchema } from '../../../schemas/api-command';

export default createApiCommand('updateGeoSequence', {
  description: 'Update a GEO prompt sequence. --steps replaces every step.',
  bodySchema: nonEmptyBody(operationBodySchema('updateGeoSequence')),
  flagAliases: { 'body-file': ['config-file'], steps: ['step'] },
});
