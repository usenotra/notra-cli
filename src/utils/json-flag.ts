/** Reads --json from raw arguments, for errors thrown before or while parsing them. */
export function hasJsonFlag(argv: ReadonlyArray<string>): boolean {
  const separator = argv.indexOf('--');
  const flags = separator === -1 ? argv : argv.slice(0, separator);
  return flags.some((value) => value === '--json' || value === '--json=true');
}
