import { createApiCommand } from '../../cli/api-command';
import { CLI } from '../../utils/cli-command';

export default createApiCommand('stopAutopilotRun', {
  description: `Stop an active run. Find its ID with \`${CLI} autopilot status\`.`,
  confirm: true,
});
