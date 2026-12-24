const CONTEXT = 2;
/** Comparing every line with every line gets slow and large, so bigger changes count as a full replacement. */
const MAX_COMPARISONS = 4_000_000;

type Change = { kind: ' ' | '-' | '+'; text: string };

/** Which lines to drop (-) and add (+) to turn one text into the other. */
function changes(before: string[], after: string[]): Change[] {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start += 1;
  let end = 0;
  while (
    end < before.length - start && end < after.length - start
    && before[before.length - 1 - end] === after[after.length - 1 - end]
  ) end += 1;
  const left = before.slice(start, before.length - end);
  const right = after.slice(start, after.length - end);

  if (left.length * right.length > MAX_COMPARISONS) {
    return [
      ...before.slice(0, start).map((text): Change => ({ kind: ' ', text })),
      ...left.map((text): Change => ({ kind: '-', text })),
      ...right.map((text): Change => ({ kind: '+', text })),
      ...before.slice(before.length - end).map((text): Change => ({ kind: ' ', text })),
    ];
  }

  // The longest run of lines both sides share, counted from the end.
  const width = right.length + 1;
  const shared = new Uint32Array((left.length + 1) * width);
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      shared[i * width + j] = left[i] === right[j]
        ? shared[(i + 1) * width + j + 1]! + 1
        : Math.max(shared[(i + 1) * width + j]!, shared[i * width + j + 1]!);
    }
  }
  const result: Change[] = before.slice(0, start).map((text) => ({ kind: ' ', text }));
  let i = 0;
  let j = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      result.push({ kind: ' ', text: left[i]! });
      i += 1;
      j += 1;
    } else if (j >= right.length || (i < left.length && shared[(i + 1) * width + j]! >= shared[i * width + j + 1]!)) {
      result.push({ kind: '-', text: left[i]! });
      i += 1;
    } else {
      result.push({ kind: '+', text: right[j]! });
      j += 1;
    }
  }
  return result.concat(before.slice(before.length - end).map((text) => ({ kind: ' ', text })));
}

/** The changed lines with a little context, and `…` where equal lines are left out. */
export function lineDiff(before: string, after: string): string[] {
  const all = changes(before.split('\n'), after.split('\n'));
  const near = all.map((_, index) =>
    all.slice(Math.max(0, index - CONTEXT), index + CONTEXT + 1).some((change) => change.kind !== ' '));
  const lines: string[] = [];
  for (const [index, { kind, text }] of all.entries()) {
    if (near[index]) lines.push(`${kind} ${text}`);
    else if (lines.length === 0 || lines.at(-1) !== '…') lines.push('…');
  }
  return near.includes(true) ? lines : [];
}
