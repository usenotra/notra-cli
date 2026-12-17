import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('listGeoProducts', {
  description: 'List what the brand sells, with the prompts filed under each product.',
});
