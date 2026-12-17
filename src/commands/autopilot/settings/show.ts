import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('getAutopilotSettings', {
  description: 'Show Autopilot settings. Add --options slack, publishing, schedule or usage for available choices. Find project IDs with `notra geo projects list`.',
});
