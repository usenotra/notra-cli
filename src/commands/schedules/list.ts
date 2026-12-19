import { createApiCommand } from '../../cli/api-command';
import { renderSchedules } from '../../utils/content-output';

export default createApiCommand('listSchedules', {
  description: 'List scheduled content-generation jobs.',
  flagAliases: { 'repository-ids': ['repo'] },
  render: renderSchedules,
});
