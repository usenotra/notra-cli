import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('publishSite', {
  defaults: { timeout: 120 },
});
