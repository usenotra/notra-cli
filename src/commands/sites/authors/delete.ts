import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('deleteSiteAuthor', {
  defaults: { timeout: 70 },
});
