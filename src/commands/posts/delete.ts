import { createApiCommand } from '../../cli/api-command';
import { renderDeletion } from '../../utils/content-output';

export default createApiCommand('deletePost', { description: 'Delete a post.', render: renderDeletion('post') });
