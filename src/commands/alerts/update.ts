import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('updateAlert', {
  description: 'Replace an alert\'s name, source, actions and enabled state. Read it with `notra alerts list` first; --no-enabled pauses it.',
});
