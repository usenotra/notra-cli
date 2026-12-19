import { createApiCommand } from '../../cli/api-command';
import { getOperation, prepareOperation } from '../../utils/api-command';
import { describeGeneration, generationJob, generationStatus, queuedJob } from '../../utils/content-output';

export default createApiCommand('createBrandIdentity', {
  description: 'Queue an asynchronous brand-identity generation from a website URL. --wait follows it until it is done.',
  wait: {
    default: false,
    path: (_args, _body, result) => prepareOperation(getOperation('getBrandIdentityGeneration'), { jobId: generationJob(result).id }, {}).path,
    status: generationStatus,
    describe: describeGeneration,
  },
  json: queuedJob,
  render: describeGeneration,
});
