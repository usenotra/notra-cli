import { createApiCommand } from '../../cli/api-command';
import { success } from '../../utils/content-output';

export default createApiCommand('createGitHubIntegration', {
  description: 'Connect a GitHub repository as an integration.',
  render: (result) => {
    const { github } = result as { github: { id: string; displayName: string } };
    return success(`Connected ${github.displayName} (${github.id}).`);
  },
});
