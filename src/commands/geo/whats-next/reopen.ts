import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('reopenGeoWhatsNextItem', {
  description: 'Put a done or dismissed What\'s next item back on the list and cancel the content gap checks still planned for it.',
});
