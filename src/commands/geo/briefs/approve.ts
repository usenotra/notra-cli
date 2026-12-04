import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('approveGeoContentBrief', {
  description: 'Approve a GEO content brief and start the writer. Uses AI credits.',
});
