import { createApiCommand } from '../../cli/api-command';
import { renderDeletion } from '../../utils/content-output';

export default createApiCommand('deleteBrandIdentity', {
  description: 'Delete a non-default brand identity.',
  render: renderDeletion('brand identity'),
});
