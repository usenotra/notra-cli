import { createApiCommand } from '../../cli/api-command';
import { getOperation, prepareOperation } from '../../utils/api-command';
import { describeSitePublication, sitePublicationWatchStatus } from '../../utils/site-publication';

export default createApiCommand('publishPostToSite', {
  description:
    'Queue a job that opens or updates the GitHub pull request for a saved post on a Notra Site, and wait for it; --no-wait prints the queued job. The post goes live only after merge.',
  defaults: { timeout: 70 },
  wait: {
    path: ({ siteId }, body) => prepareOperation(
      getOperation('getSitePublication'),
      { siteId, postId: (body as { postId: string }).postId },
      {},
    ).path,
    status: sitePublicationWatchStatus,
    describe: describeSitePublication,
  },
});
