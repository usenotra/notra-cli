import { createApiCommand } from '../../cli/api-command';
import { renderDeletion } from '../../utils/content-output';

export default createApiCommand('deleteIntegration', {
  description: 'Disconnect a GitHub or Linear integration.',
  render: renderDeletion('integration'),
});
