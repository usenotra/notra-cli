import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('disconnectGeoBingWebmaster', {
  description: 'Disconnect Bing Webmaster Tools for the whole workspace. Reconnecting needs the dashboard.',
});
