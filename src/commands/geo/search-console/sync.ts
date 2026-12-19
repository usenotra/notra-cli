import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('syncGeoSearchConsole', {
  description: 'Sync the project\'s Search Console queries now.',
  defaults: { timeout: 90 },
});
