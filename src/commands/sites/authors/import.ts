import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('importSiteAuthors', {
  defaults: { timeout: 70 },
});
