import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('getAutopilotWorkflow', {
  description: 'Read a workflow, its schedule and approval state. Use the definition field as the starting point for edits.',
});
