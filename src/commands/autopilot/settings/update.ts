import { createApiCommand } from '../../../cli/api-command';
import { updateAutopilotSettingsRequestSchema } from '../../../schemas/autopilot';
import { CLI } from '../../../utils/cli-command';

export default createApiCommand('updateAutopilotSettings', {
  description: `Change only the settings you specify. See \`${CLI} autopilot settings show\` for current values and available choices.`,
  bodySchema: updateAutopilotSettingsRequestSchema,
});
