import { createApiCommand } from '../../../cli/api-command';
import { translateGeoPromptsRequestSchema } from '../../../schemas/geo-translations';

export default createApiCommand('translateGeoPrompts', {
  description: 'Translate prompts that have no translation yet into every added language now. Uses AI credits; otherwise the next scan does it.',
  bodySchema: translateGeoPromptsRequestSchema,
  defaults: { timeout: 280 },
});
