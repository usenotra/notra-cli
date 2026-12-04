import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('redeploySiteDeployment', {
  defaults: { timeout: 70 },
});
