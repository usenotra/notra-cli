/**
 * A post's publication on a Site. Before usenotra/notra#3755 the publish call
 * answered 200 with the pull request and no job fields, so they are optional.
 */
export type SitePublicationSnapshot = {
  jobId?: string | null;
  status?: 'queued' | 'running' | 'succeeded' | 'failed' | null;
  error?: string | null;
  operation?: 'created' | 'updated' | null;
  pullRequestNumber?: number | null;
  pullRequestUrl?: string | null;
};
