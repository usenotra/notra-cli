import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('updateGeoProduct', {
  description: 'Rename a product or change its niche. `--niche null` clears it.',
});
