import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('getGeoWhatsNextItem', {
  description: 'Show whether a What\'s next item is open, done, dismissed or gone, and what Notra found when it checked the change.',
});
