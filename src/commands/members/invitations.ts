import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('listInvitations', {
  description: 'List pending workspace invitations. Read-only; send, resend and revoke them in the dashboard.',
});
