import { createApiCommand } from '../../../cli/api-command';
import { nonEmptyBody, operationBodySchema } from '../../../schemas/api-command';

export default createApiCommand('updateGeoShelfEntry', {
  description: "Open or update a Shelf Space page's ticket, or record which brands are on the page. Fields you leave out keep their value.",
  bodySchema: nonEmptyBody(operationBodySchema('updateGeoShelfEntry')),
});
