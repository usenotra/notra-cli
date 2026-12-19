import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('upsertGeoCompetitor', {
  description: 'Create or update a tracked GEO competitor. Without --domain the domain is cleared.',
  flagAliases: { 'body-file': ['config-file'], synonyms: ['synonym'] },
  body: (body) => {
    body.domain ??= null;
  },
});
