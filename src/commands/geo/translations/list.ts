import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('listGeoPromptTranslations', {
  description: 'List each added scan language with its prompt translations and the prompts it scans.',
});
