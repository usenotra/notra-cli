import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('createGeoSequence', {
  description: 'Create a GEO prompt sequence. Repeat --steps for each turn.',
  flagAliases: { 'body-file': ['config-file'], steps: ['step'] },
});
