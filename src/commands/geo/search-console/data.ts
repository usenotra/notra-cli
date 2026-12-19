import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('setGeoSearchConsoleData', {
  description: 'Turn the project\'s Google Search data on (--enabled) or off (--no-enabled). Off drops its pending Search Console suggestions and keywords.',
  confirm: true,
  defaults: { timeout: 90 },
});
