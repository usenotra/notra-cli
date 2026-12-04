import { createApiCommand } from '../../../cli/api-command';
import { operationBodySchema } from '../../../schemas/api-command';

export default createApiCommand('mergeAutopilotFinding', {
  description: 'Merge a finding’s pull request. Pass the reviewed commit as --head-sha and confirm the merge.',
  bodySchema: operationBodySchema('mergeAutopilotFinding').required({ headSha: true }),
});
