import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('setGeoCompetitorIgnored', {
  description: 'Hide a brand from competitor suggestions with --ignored, or show it again with --no-ignored.',
});
