import { createApiCommand } from '../../../cli/api-command';
import { AUTOPILOT_APPROVAL_CONFIRMATIONS } from '../../../constants/api-commands';
import { approveAutopilotItemRequestSchema } from '../../../schemas/autopilot';

export default createApiCommand('approveAutopilotItem', {
  description: 'Approve one waiting item. Pass the --action that `autopilot approvals list` shows; the call is refused if the item changed since.',
  examples: [
    '<%= config.bin %> <%= command.id %> ITEM_ID --action write',
    '<%= config.bin %> <%= command.id %> ITEM_ID --action merge --head-sha COMMIT',
  ],
  bodySchema: approveAutopilotItemRequestSchema,
  confirmMessage: (_args, _flags, body) => AUTOPILOT_APPROVAL_CONFIRMATIONS[(body as { action: string }).action],
});
