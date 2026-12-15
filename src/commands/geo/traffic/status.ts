import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('getGeoTrackingStatus', {
  description: 'Check whether notra.js page views, AI crawler requests and MCP server requests reach Notra, and which hosts were rejected.',
});
