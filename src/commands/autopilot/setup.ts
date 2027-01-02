import { createApiCommand } from '../../cli/api-command';

export default createApiCommand('setupAutopilot', {
  description: 'Set up Autopilot for a project for the first time. Starts no run and keeps settings that already exist (`created` is false then). Scheduled runs are on unless you pass --schedules-paused or --no-enabled.',
});
