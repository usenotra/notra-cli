import { createApiCommand } from '../../cli/api-command';
import { CLI } from '../../utils/cli-command';

export default createApiCommand('publishSite', {
  description: `Publish a Site's staged Design changes to the live site. Pass --revision from \`${CLI} sites branding update\` to refuse later edits; it is required for blogs hosted without GitHub, where only owners and admins can publish.`,
  defaults: { timeout: 120 },
});
