import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('deleteAlert', {
  description: 'Delete an alert. To stop it for now, replace it with `notra alerts update <alertId> --name ... --source ... --actions ... --no-enabled`, using the values from `notra alerts list`.',
});
