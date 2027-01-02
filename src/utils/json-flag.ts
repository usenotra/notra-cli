/** Reads --json from raw arguments, for errors thrown before or while parsing them. */
export function hasJsonFlag(argv: ReadonlyArray<string>): boolean {
  return argv.some((value) => value === '--json' || value === '--json=true');
}
