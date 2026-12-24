import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('dismissGeoWhatsNextItem', {
  description: 'Take a What\'s next item off the list for the whole workspace. `geo whats-next reopen` puts it back.',
});
