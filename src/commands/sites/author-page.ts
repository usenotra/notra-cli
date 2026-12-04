import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('updateSiteAuthorPage', {
  defaults: { timeout: 70 },
});
