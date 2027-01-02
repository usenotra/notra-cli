import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('releaseAutopilotFinding', {
  description: 'Give up your claim on a finding so another agent can take it. `released` is false when you held no claim.',
});
