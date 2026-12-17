import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('listGeoBingWebmasterSites', {
  description: 'List the sites the connected Bing Webmaster Tools account can read.',
});
