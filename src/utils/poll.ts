import { setTimeout as sleep } from 'node:timers/promises';
import ora, { type Ora } from 'ora';
import { TERMINAL_GENERATION_STATUSES } from '../constants/generation';
import type { PollOptions } from '../types/poll';
import { canShowSpinner } from './spinner';

class PollTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PollTimeoutError';
  }
}

export async function pollJob<T>(opts: PollOptions<T>): Promise<T> {
  const interval = opts.intervalMs ?? 2000;
  const timeout = opts.timeoutMs ?? 5 * 60 * 1000;
  const useSpinner = (opts.spinner ?? Boolean(process.stdout.isTTY)) && canShowSpinner();
  const start = Date.now();
  const deadline = start + timeout;
  const timeoutError = () => {
    const elapsedMs = Date.now() - start;
    return new PollTimeoutError(
      opts.timeoutMessage?.(elapsedMs) ?? `Polling timed out after ${Math.round(elapsedMs / 1000)}s.`,
    );
  };

  let spinner: Ora | undefined;
  if (useSpinner) {
    spinner = ora({ text: opts.spinnerLabel ?? 'Working…', stream: process.stderr }).start();
  }

  try {
    while (true) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        spinner?.fail('Timed out');
        throw timeoutError();
      }
      const snapshot = await opts.fetch(remaining);
      const status = opts.status(snapshot);
      if (spinner && opts.describe) spinner.text = opts.describe(snapshot);
      if (TERMINAL_GENERATION_STATUSES.has(status)) {
        if (Date.now() >= deadline) {
          spinner?.fail('Timed out');
          throw timeoutError();
        }
        if (spinner) {
          if (status === 'completed') spinner.succeed(opts.describe?.(snapshot));
          else spinner.fail(opts.describe?.(snapshot));
        }
        return snapshot;
      }
      await sleep(Math.min(interval, Math.max(0, deadline - Date.now())));
    }
  } catch (err) {
    spinner?.stop();
    throw err;
  }
}
