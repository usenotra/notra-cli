import { createApiCommand } from '../../cli/api-command';
import { ExitCode } from '../../constants/exit';
import { renderDeletion } from '../../utils/content-output';

export default createApiCommand('deleteSchedule', {
  description: 'Delete a schedule.',
  confirmMessage: (args) => `Delete schedule ${args.scheduleId}?`,
  confirmExitCode: ExitCode.Generic,
  render: renderDeletion('schedule'),
});
