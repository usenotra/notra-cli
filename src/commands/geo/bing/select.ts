import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('selectGeoBingWebmasterSite', {
  description: 'Pick the project\'s Bing Webmaster Tools site and run the first sync. Connect Bing in the dashboard first.',
  defaults: { timeout: 90 },
});
