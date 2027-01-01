import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('getNotificationSettings', {
  description: 'Show which workspace emails are on.',
});
