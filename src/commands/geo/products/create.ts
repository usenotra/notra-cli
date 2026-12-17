import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('createGeoProduct', {
  description: 'Add a product the brand sells; matching prompts are filed under it.',
});
