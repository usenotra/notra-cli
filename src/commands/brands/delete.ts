import { createApiCommand } from '../../cli/api-command';
import { ExitCode } from '../../constants/exit';
import { renderDeletion } from '../../utils/content-output';

export default createApiCommand('deleteBrandIdentity', {
  description: 'Delete a non-default brand identity.',
  confirmMessage: (args) => `Delete brand identity ${args.brandIdentityId}?`,
  confirmExitCode: ExitCode.Generic,
  render: renderDeletion('brand identity'),
});
