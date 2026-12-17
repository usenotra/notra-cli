import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('translateGeoPrompts', {
  description: 'Translate prompts that have no translation yet into every added language now. Uses AI credits; otherwise the next scan does it.',
  defaults: { timeout: 280, confirm: true },
});
