import { createApiCommand } from '../../../cli/api-command';
import { ExitCode } from '../../../constants/exit';

export default createApiCommand('deleteProject', {
  description: 'Delete a GEO project and all of its GEO data.',
  confirmMessage: (args) => `Delete GEO project ${args.projectId}?`,
  confirmExitCode: ExitCode.Generic,
});
