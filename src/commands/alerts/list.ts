import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('listAlerts', {
  description: 'List GEO and feedback alerts with what they watch and where they send.',
});
