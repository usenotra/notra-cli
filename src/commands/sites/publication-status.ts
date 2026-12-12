import { createApiCommand } from '../../cli/api-command';
import { describeSitePublication, sitePublicationWatchStatus } from '../../utils/site-publication';

export default createApiCommand('getSitePublication', {
  description:
    "Read the job publishing a post to a Site: queued, running, succeeded or failed, with the error and the pull request once known. --watch waits until it succeeded or failed.",
  watch: { status: sitePublicationWatchStatus, describe: describeSitePublication },
});
