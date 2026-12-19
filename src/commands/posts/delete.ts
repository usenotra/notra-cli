import { createApiCommand } from '../../cli/api-command';
import { ExitCode } from '../../constants/exit';
import { renderDeletion } from '../../utils/content-output';

export default createApiCommand('deletePost', {
  description: 'Delete a post.',
  confirmMessage: (args) => `Delete post ${args.postId}?`,
  confirmExitCode: ExitCode.Generic,
  render: renderDeletion('post'),
});
