import { createApiCommand } from '../../cli/api-command';
import { CLI } from '../../utils/cli-command';

export default createApiCommand('startAutopilotWorkflowRun', {
  description: `Run a saved custom workflow now. Find its ID with \`${CLI} autopilot status\`.`,
});
