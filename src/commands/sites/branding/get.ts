import { createApiCommand } from '../../../cli/api-command';

export default createApiCommand('getSiteBranding', {
  description: "Read a Site's live, base and draft branding, and the revision that updates need. Use draft when it is set, otherwise base.",
});
