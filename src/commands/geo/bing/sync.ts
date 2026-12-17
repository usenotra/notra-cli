import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('syncGeoBingWebmaster', {
  description: 'Sync the project\'s Bing Webmaster Tools queries now.',
  defaults: { timeout: 90 },
});
