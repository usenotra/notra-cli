import { createApiCommand } from '../../../cli/api-command';
import { isRecord } from '../../../utils/records';

export default createApiCommand('markGeoWhatsNextDone', {
  description: 'Report that you finished a What\'s next item. Content gaps need --recheck (with --url) or --no-recheck; rechecking a gap uses AI answers from your plan.',
  confirmMessage: (_args, _flags, body) => isRecord(body) && body.recheck === true && String(body.key).startsWith('gap:')
    ? 'Recheck this content gap? Notra scans its prompts again for up to 7 days, which uses AI answers from your plan.'
    : undefined,
});
