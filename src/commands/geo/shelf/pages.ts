import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('listGeoShelf', { description: 'List Shelf Space pages (pages AI answers cite) with their next steps. Not the same as `geo shelf list`, which lists cited shelf sources.' });
