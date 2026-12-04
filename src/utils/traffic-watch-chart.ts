import chalk from 'chalk';
import { trafficLabels, trafficSources, utcDay, type TrafficSnapshot, type TrafficSource, type TrafficWindow } from './traffic-watch-data';

export type TrafficChart = 'signal' | 'bars';

export type TrafficScreen = {
  source: TrafficSource;
  days: TrafficWindow;
  chart: TrafficChart;
  snapshot?: TrafficSnapshot;
  selectedDay?: string;
  showKeys?: boolean;
  status: string;
  issue?: string;
  nextIn?: number;
  width: number;
  height: number;
  now: Date;
};

const number = new Intl.NumberFormat('en-US');
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const shortDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const formatDay = (date: string) => shortDay.format(new Date(date));
const accent = chalk.level >= 2 ? chalk.hex('#818CF8') : chalk.blueBright;
const brailleDots = [[1, 2, 4, 64], [8, 16, 32, 128]] as const;
const tickSteps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

export function renderTrafficWatch(screen: TrafficScreen): string {
  const width = Math.min(screen.width - 1, 160);
  if (width < 41 || screen.height < 17) return 'Enlarge terminal · q to quit'.slice(0, Math.max(width, 0));
  const trim = (line: string) => line.length <= width ? line : line.slice(0, width - 1) + '…';
  const { source, snapshot, selectedDay, showKeys } = screen;
  const labels = trafficLabels[source];
  const points = snapshot?.points ?? [];
  const latest = points.at(-1);
  const today = utcDay(screen.now);
  const selected = points.findIndex((p) => p.day === selectedDay);
  const point = points[selected];
  const empty = !snapshot ? (screen.issue ? 'No data loaded' : '')
    : !snapshot.configured ? 'Analytics isn’t configured for this source'
    : !points.some((p) => p.primary || p.secondary) ? 'No analytics activity in this window' : undefined;
  const heading = `${labels.tab} · ${screen.days}d`;
  const live = screen.status === 'Live';
  const status = live ? '● Live' : screen.status;
  const stamp = snapshot ? `Updated ${snapshot.fetchedAt.toISOString().slice(11, 19)} UTC` : '';
  const wait = screen.nextIn === undefined ? '' : `Next in ${screen.nextIn}s`;
  const refreshInfo = [stamp, wait].filter(Boolean).join(' · ');
  const issue = screen.issue ? [chalk.yellow(trim([screen.issue, wait].filter(Boolean).join(' · ')))] : [];
  const detail = showKeys ? [
    trafficSources.map((key, i) => `${i + 1} ${trafficLabels[key].tab}`).join('  '),
    '← → inspect   d range   p pause/resume',
    'r refresh   Esc reset   q quit',
    refreshInfo,
  ].filter(Boolean).map((line) => chalk.dim(trim(line))) : point ? fitReadout(point, labels, today, width) : [];
  const footer = ['', ...detail, chalk.dim(showKeys ? '? hide keys' : '? keys')];
  const chartHeight = Math.min(22, Math.round(width / 6), screen.height - 5 - issue.length - footer.length);
  const primary = latest ? number.format(latest.primary) : '';
  const unit = latest ? `${labels.primary.toLowerCase()} ${latest.day === today ? 'today (partial)' : formatDay(latest.day)}` : '';

  return [
    chalk.bold(heading) + ' '.repeat(width - heading.length - status.length) +
      (screen.issue ? chalk.yellow(status) : live ? chalk.green('●') + chalk.dim(' Live') : chalk.dim(status)),
    latest
      ? chalk.bold(primary.length + unit.length + 1 <= width ? primary : compact.format(latest.primary)) + ' ' + chalk.dim(unit)
      : chalk.bold(labels.primary),
    ...issue,
    '',
    ...(empty === undefined ? plot(points.map((p) => p.primary), points.map((p) => p.day), selected, width, chartHeight, screen.chart) : empty ? [chalk.dim(trim(empty))] : []),
    ...footer,
  ].join('\r\n');
}

function fitReadout(
  point: TrafficSnapshot['points'][number],
  labels: { primary: string; secondary: string },
  today: string,
  width: number,
): string[] {
  const date = formatDay(point.day) + (point.day === today ? ' · Partial' : '');
  const primary = `${labels.primary} ${number.format(point.primary)}`;
  const secondary = `${labels.secondary} ${number.format(point.secondary)}`;
  const counts = `${primary}  ${secondary}`;
  const oneLine = `${date}  ${counts}`;
  if (oneLine.length <= width) return [oneLine];
  return counts.length <= width ? [date, counts] : [date, primary, secondary];
}

function plot(values: number[], days: string[], selected: number, width: number, rows: number, style: TrafficChart): string[] {
  const cols = width - 7;
  const divisions = rows < 5 ? 2 : 4;
  const target = Math.max(1, Math.max(...values) / divisions);
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = Math.ceil(magnitude * (tickSteps.find((value) => value * magnitude >= target) ?? 10));
  const max = step * divisions;
  const at = (i: number) => style === 'bars'
    ? Math.floor((i + 0.5) * cols / values.length)
    : Math.round(i * (cols - 1) / (values.length - 1));
  const ticks = new Map(Array.from({ length: 3 }, (_, i) => {
    const n = max * (2 - i) / 2;
    const label = compact.format(n);
    return [Math.round(i * (rows - 1) / 2), label.length > 5 ? n.toExponential(0) : label] as const;
  }));
  const line = style === 'bars' ? bars(values, max, cols, rows) : signal(values, max, cols, rows);
  const focusCol = selected < 0 ? -1 : at(selected);
  const highlightedBar = selected < 0 ? values.length - 1 : selected;
  const raster = line.map((row, y) => {
    const tick = ticks.get(y);
    const axis = chalk.dim((tick ?? '').slice(0, 5).padStart(5) + '  ');
    const plot = Array.from(row, (char, x) => {
      const blank = char === ' ' || char === '⠀';
      if (blank) return x === focusCol ? chalk.gray('┆') : ' ';
      const highlighted = Math.floor(((x + 1) * values.length - 1) / cols) === highlightedBar;
      return style === 'signal' || highlighted ? accent(char) : chalk.gray(char);
    }).join('');
    return axis + plot;
  });
  const labels = Array<string>(cols).fill(' ');
  const indexes = cols >= 60 ? [0, Math.floor((days.length - 1) / 2), days.length - 1] : [0, days.length - 1];
  for (const i of indexes) {
    const text = formatDay(days[i]!);
    const position = Math.min(cols - text.length, Math.max(0, at(i) - Math.floor(text.length / 2)));
    labels.splice(position, text.length, ...text);
  }
  return [...raster, chalk.dim(' '.repeat(7) + labels.join(''))];
}

function signal(values: number[], max: number, cols: number, rows: number): string[] {
  const cells = Array.from({ length: rows }, () => Array<number>(cols).fill(0));
  const pixelY = (value: number) => Math.round((1 - value / max) * (rows * 4 - 1));
  let previous = pixelY(values[0]!);
  for (let x = 0; x < cols * 2; x++) {
    const point = x * (values.length - 1) / (cols * 2 - 1);
    const i = Math.floor(point);
    const value = values[i]!;
    const y = pixelY(value + ((values[i + 1] ?? value) - value) * (point - i));
    const column = Math.floor(x / 2);
    for (let p = Math.min(previous, y); p <= Math.max(previous, y); p++) {
      cells[Math.floor(p / 4)]![column]! |= brailleDots[x % 2]![p % 4]!;
    }
    previous = y;
  }
  return cells.map((row) => row.map((cell) => String.fromCodePoint(0x2800 + cell)).join(''));
}

function bars(values: number[], max: number, cols: number, rows: number): string[] {
  const blocks = ' ▁▂▃▄▅▆▇█';
  return Array.from({ length: rows }, (_, y) => values.map((value, i) => {
    const slot = Math.floor((i + 1) * cols / values.length) - Math.floor(i * cols / values.length);
    const body = Math.max(1, Math.floor(slot * 0.65));
    const left = Math.floor((slot - body) / 2);
    const height = Math.min(8, Math.max(0, Math.round((value / max * rows - (rows - 1 - y)) * 8)));
    return ' '.repeat(left) + blocks[height]!.repeat(body) + ' '.repeat(slot - body - left);
  }).join(''));
}
