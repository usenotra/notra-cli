import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('upsertSiteAuthor', {
  defaults: { timeout: 70 },
});
