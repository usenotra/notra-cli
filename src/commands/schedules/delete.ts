import { createApiCommand } from '../../cli/api-command';
import { renderDeletion } from '../../utils/content-output';

export default createApiCommand('deleteSchedule', { description: 'Delete a schedule.', render: renderDeletion('schedule') });
