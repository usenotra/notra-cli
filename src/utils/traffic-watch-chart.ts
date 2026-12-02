import chalk from 'chalk';
import { trafficLabels, trafficSources, utcDay, type TrafficSnapshot, type TrafficSource, type TrafficWindow } from './traffic-watch-data';

export type TrafficChart = 'signal' | 'bars';

export type TrafficScreen = {
  projectId: string;
  source: TrafficSource;
  days: TrafficWindow;
  chart: TrafficChart;
  snapshot?: TrafficSnapshot;
  selectedDay?: string;
  status: string;
  issue?: string;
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
  const sides = (left: string, right: string) => left + ' '.repeat(Math.max(1, width - left.length - right.length)) + right;
  const { source, snapshot, selectedDay } = screen;
  const labels = trafficLabels[source];
  const points = snapshot?.points ?? [];
  const latest = points.at(-1);
  const today = utcDay(screen.now);
  const selected = points.findIndex((p) => p.day === selectedDay);
  const focus = selected < 0 ? points.length - 1 : selected;
  const point = points[focus];
  const separator = chalk.gray('─'.repeat(width));
  const empty = !snapshot
    ? (screen.issue ? 'No data loaded' : 'Waiting for analytics…')
    : !snapshot.configured ? 'Analytics isn’t configured for this source'
    : !points.some((p) => p.primary || p.secondary) ? 'No analytics activity in this window' : undefined;
  const title = 'notra › traffic watch';
  const mode = `${screen.days}d · ${screen.chart}`;
  const stamp = snapshot ? ` · Updated ${snapshot.fetchedAt.toISOString().slice(11, 19)} UTC` : '';
  const live = screen.status.startsWith('Live');
  const status = trim(`${live ? '● ' : ''}${screen.status}${screen.issue ? ` · ${screen.issue}` : ''}${stamp}`);
  const pauseAction = screen.status.startsWith('Paused') ? 'resume' : 'pause';
  const control = `← → day   d range   r refresh   p ${pauseAction}   q quit`;
  const controls = control.length <= width ? [control] : ['← → day  d range  r refresh', 'p pause/resume  q quit'];
  const readout = point ? fitReadout(point, labels, today, width) : [''];
  const chartHeight = Math.min(22, Math.round(width / 6), screen.height - 8 - controls.length - readout.length);
  const primary = latest ? number.format(latest.primary) : '';
  const unit = latest ? `${labels.primary.toLowerCase()} ${latest.day === today ? 'today (partial)' : formatDay(latest.day)}` : '';

  return [
    chalk.bold(sides(title, trimProject(screen.projectId, width - title.length - 2))),
    trafficSources.map((key, i) => {
      const tab = `${i + 1} ${trafficLabels[key].tab}`;
      return key === source ? accent.bold(`[${tab}]`) : chalk.dim(tab);
    }).join(' ') + '  ' + chalk.dim(mode),
    screen.issue ? chalk.yellow(status) : live ? chalk.green('●') + chalk.dim(status.slice(1)) : chalk.dim(status),
    separator,
    latest
      ? chalk.bold(primary.length + unit.length + 1 <= width ? primary : compact.format(latest.primary)) + ' ' + chalk.dim(unit)
      : chalk.bold(labels.primary),
    ...(empty ? ['', chalk.dim(trim(empty)), ''] : plot(points.map((p) => p.primary), points.map((p) => p.day), focus, width, chartHeight, screen.chart)),
    ...readout,
    separator,
    ...controls.map((line) => chalk.dim(line)),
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

function trimProject(projectId: string, width: number): string {
  return projectId.length <= width ? projectId : projectId.slice(0, width - 1) + '…';
}

function plot(values: number[], days: string[], focus: number, width: number, rows: number, style: TrafficChart): string[] {
  const cols = width - 7;
  const divisions = rows < 5 ? 2 : 4;
  const target = Math.max(1, Math.max(...values) / divisions);
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = Math.ceil(magnitude * (tickSteps.find((value) => value * magnitude >= target) ?? 10));
  const max = step * divisions;
  const at = (i: number) => style === 'bars'
    ? Math.floor((i + 0.5) * cols / values.length)
    : Math.round(i * (cols - 1) / (values.length - 1));
  const ticks = new Map(Array.from({ length: divisions + 1 }, (_, i) => {
    const n = step * (divisions - i);
    const label = compact.format(n);
    return [Math.round(i * (rows - 1) / divisions), label.length > 5 ? n.toExponential(0) : label] as const;
  }));
  const line = style === 'bars' ? bars(values, max, cols, rows) : signal(values, max, cols, rows);
  const focusCol = at(focus);
  const raster = line.map((row, y) => {
    const tick = ticks.get(y);
    const axis = chalk.dim((tick ?? '').slice(0, 5).padStart(5) + '  ');
    const plot = Array.from(row, (char, x) => {
      const selected = style === 'bars' ? Math.floor(((x + 1) * values.length - 1) / cols) === focus : x === focusCol;
      const blank = char === ' ' || char === '⠀';
      if (blank && x === focusCol) return accent('┆');
      if (blank) return tick && x % 3 === 0 ? chalk.gray('·') : ' ';
      return style === 'signal' || selected ? accent(char) : chalk.gray(char);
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
