import { createApiCommand } from '../../../cli/api-command';
import { updateAutopilotSettingsRequestSchema } from '../../../schemas/autopilot';

export default createApiCommand('updateAutopilotSettings', {
  description: 'Change only the settings you specify. See `notra autopilot settings show` for current values and available choices.',
  bodySchema: updateAutopilotSettingsRequestSchema,
});
