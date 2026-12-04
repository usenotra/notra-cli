import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('getGeoTrafficOverview', {
  description: 'Get AI traffic totals, sources, and daily trends.',
});
