import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('getGeoTrafficLog', { description: 'Get recent AI traffic events. --visitor-types and --categories take comma-separated lists.' });
