import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('listGeoLanguages', {
  description: 'List the languages a GEO project can scan, by the names `geo settings update` takes.',
});
