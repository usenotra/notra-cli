import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('addGeoTrackedDomain', {
  description: 'Track one more domain for a project, such as a host listed in rejectedHosts by `geo traffic status`.',
});
