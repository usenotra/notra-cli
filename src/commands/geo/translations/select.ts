import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('selectGeoPromptTranslation', {
  description: 'Add a prompt to (--selected) or remove it from (--no-selected) the prompts a language scans.',
});
