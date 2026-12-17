import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('deleteAlert', {
  description: 'Delete an alert. To stop it for now, use `notra alerts update --no-enabled` instead.',
});
