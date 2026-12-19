import { createApiCommand } from '../../cli/api-command';
import {
  generationFailure,
  generationStatus,
  renderPostGenerationStatus,
} from '../../utils/content-output';

export default createApiCommand('getPostGeneration', {
  description: 'Read the status of a post-generation job.',
  watch: { status: generationStatus, describe: (result) => `Job ${(result as { job: { id: string } }).job.id}: ${(result as { job: { status: string } }).job.status}` },
  render: renderPostGenerationStatus,
  renderError: generationFailure,
});
