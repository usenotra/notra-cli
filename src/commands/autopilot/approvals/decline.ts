import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('declineAutopilotItem', {
  description: 'Decline one waiting item: drops the idea, or closes its pull request or pitch. Pass the --action that `autopilot approvals list` shows.',
});
