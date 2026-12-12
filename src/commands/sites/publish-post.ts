import { createApiCommand } from '../../cli/api-command';
import { describeSitePublication, sitePublicationWatchStatus } from '../../utils/site-publication';

export default createApiCommand('publishPostToSite', {
  description:
    'Queue a job that opens or updates the GitHub pull request for a saved post on a Notra Site, and wait for it; --no-wait prints the queued job. The post goes live only after merge.',
  defaults: { timeout: 70 },
  wait: {
    path: ({ siteId }, body) =>
      `/v1/sites/${encodeURIComponent(siteId ?? '')}/publications/${encodeURIComponent((body as { postId: string }).postId)}`,
    status: sitePublicationWatchStatus,
    describe: describeSitePublication,
  },
});
