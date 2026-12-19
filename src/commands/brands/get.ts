import { createApiCommand } from '../../cli/api-command';
import { renderBrand } from '../../utils/content-output';

export default createApiCommand('getBrandIdentity', {
  description: 'Fetch a single brand identity by ID.',
  notFound: (result, { brandIdentityId }) => (
    (result as { brandIdentity: unknown }).brandIdentity ? undefined : `Brand identity ${brandIdentityId} not found.`
  ),
  render: renderBrand,
});
