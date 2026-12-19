import { createApiCommand } from '../../cli/api-command';
import {
  generationFailure,
  generationStatus,
  renderBrandGenerationStatus,
} from '../../utils/content-output';

export default createApiCommand('getBrandIdentityGeneration', {
  description: 'Read the status of a brand-identity generation job.',
  watch: { status: generationStatus, describe: (result) => `Job ${(result as { job: { id: string } }).job.id}: ${(result as { job: { status: string } }).job.status}` },
  render: renderBrandGenerationStatus,
  renderError: generationFailure,
});
