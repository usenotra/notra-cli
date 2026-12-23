import { createApiCommand } from '../../../cli/api-command';
import { CLI } from '../../../utils/cli-command';

export default createApiCommand('getAutopilotSettings', {
  description: `Show Autopilot settings. Add --options slack, publishing, schedule or usage for available choices. Find project IDs with \`${CLI} geo projects list\`.`,
});
