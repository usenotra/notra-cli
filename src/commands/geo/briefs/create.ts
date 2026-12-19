import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('planGeoContentBrief', {
  description: 'Research a topic and create a GEO content brief. Uses AI credits.',
  defaults: { timeout: 255 },
  flagAliases: { 'body-file': ['config-file'], 'brand-voice-ids': ['brand-voice'], 'competitor-ids': ['competitor'] },
});
