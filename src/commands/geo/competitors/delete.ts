import { createApiCommand } from '../../../cli/api-command';
import { ExitCode } from '../../../constants/exit';

export default createApiCommand('deleteGeoCompetitor', {
  description: 'Stop tracking a GEO competitor.',
  confirmMessage: (args) => `Delete GEO competitor ${args.name}?`,
  confirmExitCode: ExitCode.Generic,
});
