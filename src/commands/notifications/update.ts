import { createApiCommand } from '../../cli/api-command';
import { CLI } from '../../utils/cli-command';
import { foldNotificationFlags, notificationFlags } from '../../utils/notification-flags';

export default createApiCommand('updateNotificationSettings', {
  description: `Turn workspace emails on or off; the ones you leave out stay as they are. Needs the workspace owner's sign-in or account API key. Get the workspace ID from \`${CLI} whoami\`: it guards against changing the wrong one.`,
  examples: ['<%= config.bin %> <%= command.id %> --expected-workspace-id WORKSPACE_ID --no-daily-summary'],
  flags: notificationFlags,
  body: foldNotificationFlags,
});
