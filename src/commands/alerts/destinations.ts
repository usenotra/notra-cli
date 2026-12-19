import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('listAlertDestinations', {
  description: 'Check whether Slack has a notification channel, and which members can get alert emails, before creating an alert.',
});
