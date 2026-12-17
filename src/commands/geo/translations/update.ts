import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('updateGeoPromptTranslation', {
  description: 'Replace Notra\'s translation of a prompt with your own text.',
});
