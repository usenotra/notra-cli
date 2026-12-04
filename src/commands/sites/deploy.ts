import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('startSiteDeployment', {
  defaults: { timeout: 70 },
});
