import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('publishPostToSite', {
  description: 'Open or update the GitHub pull request for a saved post on a Notra Site. It goes live only after merge.',
  defaults: { timeout: 70 },
});
