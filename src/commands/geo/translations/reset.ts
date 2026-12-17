import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('resetGeoPromptTranslation', {
  description: 'Drop your edited translation and go back to Notra\'s.',
  confirm: false,
});
