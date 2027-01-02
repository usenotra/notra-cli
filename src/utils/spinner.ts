/** ora loops forever erasing lines when a terminal reports a width of 0, as some containers and scripts do. */
export function canShowSpinner(): boolean {
  return Boolean(process.stderr.isTTY) && process.stderr.columns !== 0;
}
