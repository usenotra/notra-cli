import { createApiCommand } from '../../cli/api-command';
import { ExitCode } from '../../constants/exit';
import { renderDeletion } from '../../utils/content-output';

export default createApiCommand('deleteIntegration', {
  description: 'Disconnect a GitHub or Linear integration.',
  confirmMessage: (args) => `Disconnect integration ${args.integrationId}?`,
  confirmExitCode: ExitCode.Generic,
  render: renderDeletion('integration', 'Removed'),
});
