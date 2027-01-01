import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('listGeoFanouts', {
  description: 'List the web searches AI engines ran behind their answers, most frequent first, with citations, mentions and your search rank.',
});
