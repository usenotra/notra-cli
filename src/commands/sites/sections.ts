import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('updateSiteSections', {
  defaults: { timeout: 70 },
});
