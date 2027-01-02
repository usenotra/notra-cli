import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('getGeoPromptFanouts', {
  description: 'Get the web searches each AI engine ran for one tracked prompt.',
});
