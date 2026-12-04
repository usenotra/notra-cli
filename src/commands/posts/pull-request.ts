import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('createPostPullRequest', {
  description: 'Open or update a draft GitHub pull request for a saved blog post or changelog.',
  defaults: { timeout: 160 },
});
