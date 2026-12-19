import { createApiCommand } from '../../cli/api-command';
import { renderIntegrations } from '../../utils/content-output';

export default createApiCommand('listIntegrations', {
  description: 'List GitHub, Linear, and Slack integrations.',
  render: renderIntegrations,
});
