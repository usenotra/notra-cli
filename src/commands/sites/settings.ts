import { createApiCommand } from '../../cli/api-command';
import { updateSiteSettingsRequestSchema } from '../../schemas/sites';

export default createApiCommand('updateSiteSettings', {
  description: 'Change only the Site settings you pass: repository, branch, previews, branding, analytics or headless mode. Needs a workspace owner or admin; preview passwords, domains and content keys stay in the dashboard. See `notra sites get` for current values.',
  bodySchema: updateSiteSettingsRequestSchema,
  confirm: true,
  defaults: { timeout: 70 },
});
