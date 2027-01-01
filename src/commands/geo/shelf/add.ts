import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('createGeoShelfEntry', {
  description: 'Add a page to Shelf Space by hand, such as a listicle your brand should be on. Notra reads the page after the next scan.',
});
