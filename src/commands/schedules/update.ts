import { createApiCommand } from '../../cli/api-command';
import { updateScheduleRequestSchema } from '../../schemas/schedules';
import { success } from '../../utils/content-output';

export default createApiCommand('updateSchedule', {
  description: 'Update a schedule. Send only the fields to change; omitted fields keep their value.',
  bodySchema: updateScheduleRequestSchema,
  flagAliases: { 'body-file': ['config-file'] },
  render: (result) => success(`Updated schedule ${(result as { schedule: { id: string } }).schedule.id}.`),
});
