import { createApiCommand } from '../cli/api-command';

export default createApiCommand('getCredits', {
  description: "Show the workspace's AI credits. Amounts are in US cents; null means no balance was reported, not unlimited.",
});
