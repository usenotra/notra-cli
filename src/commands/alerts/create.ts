import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('createAlert', {
  description: 'Create a GEO or feedback alert. Pass --source and --actions as JSON, for example --source \'{"signal":"visibility_drop","threshold":10}\'. Needs a member who sees every project.',
});
