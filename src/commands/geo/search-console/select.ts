import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('selectGeoSearchConsoleProperty', {
  description: 'Pick the project\'s Search Console property and run the first sync. Connect Google in the dashboard first.',
  defaults: { timeout: 90 },
});
