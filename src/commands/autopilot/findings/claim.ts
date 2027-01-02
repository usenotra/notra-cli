import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('claimAutopilotFinding', {
  description: 'Claim a finding before your own agent makes its change, so no other agent takes it. Find one with `autopilot findings list --ready true`. Claim again to renew.',
});
