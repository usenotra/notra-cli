import { createApiCommand } from '../../cli/api-command';
import { renderBrands } from '../../utils/content-output';

export default createApiCommand('listBrandIdentities', { description: 'List brand identities.', render: renderBrands });
