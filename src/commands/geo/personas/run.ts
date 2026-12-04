import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('runGeoPersona', {
  defaults: { timeout: 300 },
});
