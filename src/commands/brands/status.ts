import { createApiCommand } from '../../cli/api-command';
import { describeGeneration, generationStatus } from '../../utils/content-output';

export default createApiCommand('getBrandIdentityGeneration', {
  description: 'Read the status of a brand-identity generation job.',
  watch: { status: generationStatus, describe: describeGeneration },
  render: describeGeneration,
});
