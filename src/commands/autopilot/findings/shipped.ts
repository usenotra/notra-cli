import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('reportAutopilotFindingShipped', {
  description: "Report that a finding's change is live, once it is deployed rather than merged. Notra then loads the page and measures the result.",
});
