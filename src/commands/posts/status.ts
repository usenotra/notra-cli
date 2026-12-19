import { createApiCommand } from '../../cli/api-command';
import { describeGeneration, generationStatus } from '../../utils/content-output';

export default createApiCommand('getPostGeneration', {
  description: 'Read the status of a post-generation job.',
  watch: { status: generationStatus, describe: describeGeneration },
  render: describeGeneration,
});
