export type PollOptions<T> = {
  fetch: (timeoutMs: number) => Promise<T>;
  status: (snapshot: T) => string;
  describe?: (snapshot: T) => string;
  intervalMs?: number;
  timeoutMs?: number;
  timeoutMessage?: (elapsedMs: number) => string;
  spinnerLabel?: string;
  spinner?: boolean;
};
