import { createApiCommand } from '../../../cli/api-command';
import { ExitCode } from '../../../constants/exit';

export default createApiCommand('deleteGeoSequence', {
  description: 'Delete a GEO prompt sequence.',
  confirmMessage: (args) => `Delete GEO sequence ${args.sequenceId}?`,
  confirmExitCode: ExitCode.Generic,
});
