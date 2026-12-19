import { createApiCommand } from '../../cli/api-command';
import { renderPosts } from '../../utils/content-output';

export default createApiCommand('listPosts', {
  description: 'List posts in the current organization.',
  flagAliases: { 'brand-identity-id': ['brand'] },
  render: renderPosts,
});
