import { createApiCommand } from '../../../cli/api-command';
import { ExitCode } from '../../../constants/exit';

export default createApiCommand('deleteGeoPrompt', {
  description: 'Stop tracking a GEO prompt.',
  confirmMessage: (args) => `Delete GEO prompt ${args.promptId}?`,
  confirmExitCode: ExitCode.Generic,
});
