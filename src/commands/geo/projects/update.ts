import { createApiCommand } from '../../../cli/api-command';
import { nonEmptyBody, operationBodySchema } from '../../../schemas/api-command';

export default createApiCommand('updateProject', {
  description: 'Update a GEO project.',
  bodySchema: nonEmptyBody(operationBodySchema('updateProject')),
});
