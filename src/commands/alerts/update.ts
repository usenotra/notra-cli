import { createApiCommand } from '../../cli/api-command';
import { CLI } from '../../utils/cli-command';

export default createApiCommand('updateAlert', {
  description: `Replace an alert's name, source, actions and enabled state. Read it with \`${CLI} alerts list\` first; --no-enabled pauses it.`,
});
