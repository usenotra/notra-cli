import { createApiCommand } from '../../../cli/api-command';
import { updateSiteBrandingBodySchema } from '../../../schemas/sites';
import { CLI } from '../../../utils/cli-command';

export default createApiCommand('updateSiteBranding', {
  description: `Stage only the branding you pass; publish it with \`${CLI} sites publish-design\`. Get --revision from \`${CLI} sites branding get\`. An empty value like --logo-light "" clears a logo, favicon, link or optional color. Blogs hosted without GitHub need an owner or admin signed in or with an account API key.`,
  bodySchema: updateSiteBrandingBodySchema,
  defaults: { timeout: 70 },
});
