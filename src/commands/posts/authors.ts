import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('listPostAuthors', {
  description: 'List the authors a post can credit. Pass their IDs as --author-id to posts update. For authors of a hosted Site see `sites authors list`.',
});
