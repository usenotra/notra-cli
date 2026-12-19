import { createApiCommand } from '../../../cli/api-command';
import { nonEmptyBody, operationBodySchema } from '../../../schemas/api-command';

export default createApiCommand('updateGeoPrompt', {
  description: 'Enable, disable or reword a tracked GEO prompt.',
  bodySchema: nonEmptyBody(operationBodySchema('updateGeoPrompt')),
});
