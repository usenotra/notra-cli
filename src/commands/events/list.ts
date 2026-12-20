import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('listEvents', { description: 'List workspace events oldest first, the same events webhooks deliver. Page with --cursor from nextCursor.' });
