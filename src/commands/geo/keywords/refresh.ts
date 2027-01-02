import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('refreshGeoKeywords', {
  description: 'Rebuild the keyword clusters from the latest search data. Takes up to a minute, changes cluster IDs and is limited to 5 per workspace every 10 minutes.',
  defaults: { timeout: 120 },
});
