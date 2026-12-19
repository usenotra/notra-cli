import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('disconnectGeoSearchConsole', {
  description: 'Disconnect Google Search Console for the whole workspace. Reconnecting needs the dashboard.',
});
