import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('listAutopilotApprovals', {
  description: 'List what waits for your yes or no, newest first: pull requests to merge, drafts to publish, ideas to write and pitches to send. `action` says what approving does.',
});
