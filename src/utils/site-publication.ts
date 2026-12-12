import type { WatchStatus } from '../types/api-command';
import type { SitePublicationSnapshot } from '../types/site-publication';

/**
 * Done once the job succeeded or failed. A response without a job, from an API
 * that still publishes synchronously, already holds the pull request.
 */
export function sitePublicationWatchStatus(result: unknown): WatchStatus {
  const { jobId, status, pullRequestNumber } = result as SitePublicationSnapshot;
  if (status === 'queued' || status === 'running') return 'running';
  if (status === 'failed') return 'failed';
  if (status === 'succeeded' || (jobId === undefined && typeof pullRequestNumber === 'number')) return 'completed';
  return 'failed';
}

export function describeSitePublication(result: unknown): string {
  const { jobId, status, error, operation, pullRequestNumber, pullRequestUrl } = result as SitePublicationSnapshot;
  const pullRequest = typeof pullRequestNumber === 'number'
    ? `pull request #${pullRequestNumber}${pullRequestUrl ? ` (${pullRequestUrl})` : ''}`
    : undefined;
  switch (sitePublicationWatchStatus(result)) {
    case 'running':
      return `Publication ${jobId} ${status}${error ? `, retrying: ${error}` : ''}`;
    case 'completed':
      return pullRequest ? `Published to ${pullRequest}${operation ? `, ${operation}` : ''}` : 'Published';
    default:
      if (status === 'failed') return `Publication failed${error ? `: ${error}` : ''}`;
      return 'This post was never published to this Site';
  }
}
