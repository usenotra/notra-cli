import { createApiCommand } from '../../cli/api-command';
import { CLI } from '../../utils/cli-command';

export default createApiCommand('getWorkspaces', {
  defaults: { 'include-pending': 'true' },
  unscoped: true,
  description: `List accessible workspaces. Use \`${CLI} workspaces use\` to pick one for an account API key.`,
});
