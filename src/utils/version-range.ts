function parseVersion(version: string): [number, number, number] | null {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(version.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compareVersions(left: [number, number, number], right: [number, number, number]): number {
  for (let index = 0; index < 3; index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

export function satisfiesRange(version: string, range: string): boolean {
  const installed = parseVersion(version);
  if (!installed) return false;
  const caret = range.startsWith('^');
  const wanted = parseVersion(caret ? range.slice(1) : range);
  if (!wanted) return false;
  if (!caret) return compareVersions(installed, wanted) === 0;
  if (compareVersions(installed, wanted) < 0) return false;
  const [major, minor, patch] = wanted;
  if (major > 0) return installed[0] === major;
  if (minor > 0) return installed[0] === 0 && installed[1] === minor;
  return installed[0] === 0 && installed[1] === 0 && installed[2] === patch;
}
