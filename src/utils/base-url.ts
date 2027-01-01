import { Errors } from '../cli/core';
import { ExitCode } from '../constants/exit';

/** Fails with the setting's name instead of fetch's bare "Invalid URL". */
export function assertBaseUrl(value: string, setting: string): void {
  if (/^https?:$/.test(URL.parse(value)?.protocol ?? '')) return;
  throw new Errors.CLIError(
    `${setting} must be a full address like https://api.usenotra.com, received ${JSON.stringify(value)}.`,
    { exit: ExitCode.Usage },
  );
}
