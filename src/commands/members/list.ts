import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('listMembers', {
  description: 'List workspace members with their role and project access. Read-only; invite, change roles and remove members in the dashboard.',
});
