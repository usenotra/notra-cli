import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('runGeoSequence', {
  description: 'Run a GEO prompt sequence now. Uses AI credits.',
  defaults: { timeout: 300 },
});
