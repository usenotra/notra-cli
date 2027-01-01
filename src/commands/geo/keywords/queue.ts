import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('queueGeoKeywordAutopilot', {
  description: "Queue a keyword cluster's next step as an Autopilot idea. Only works when its nextAction is fix_page or write_page. Nothing is written or charged until someone writes the idea.",
});
