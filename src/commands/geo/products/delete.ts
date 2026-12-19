import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('deleteGeoProduct', {
  description: 'Remove a product. Its prompts stay tracked.',
});
