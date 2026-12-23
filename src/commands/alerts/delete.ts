import { createApiCommand } from '../../cli/api-command';
import { CLI } from '../../utils/cli-command';

export default createApiCommand('deleteAlert', {
  description: `Delete an alert. To stop it for now, replace it with \`${CLI} alerts update <alertId> --name ... --source ... --actions ... --no-enabled\`, using the values from \`${CLI} alerts list\`.`,
});
