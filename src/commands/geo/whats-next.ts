import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('listGeoWhatsNext', {
  description: 'List everything waiting on you in a GEO project, ranked by what it returns for the time it takes, first items first. `featured` marks the items, at most five, the dashboard\'s What\'s next card shows.',
});
