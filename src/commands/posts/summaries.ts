import { createApiCommand } from '../../cli/api-command';
import { renderPosts } from '../../utils/content-output';

export default createApiCommand('listPostSummaries', {
  description: 'List posts without their text: the same filters and pages as posts list, with much shorter JSON. Only published posts unless you pass --status draft,published.',
  render: renderPosts,
});
