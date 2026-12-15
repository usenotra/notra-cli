/** Lets a second `--save-env` run wait for the first instead of racing it. */
export const ENV_FILE_LOCK_OPTIONS = {
  realpath: false,
  stale: 30_000,
  update: 5_000,
  retries: { retries: 60, factor: 1.2, minTimeout: 50, maxTimeout: 1_000 },
};

/** Windows refuses to replace a file an editor or scanner holds open; retry briefly. */
export const ENV_FILE_RENAME_RETRIES = 10;
