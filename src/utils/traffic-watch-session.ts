import { emitKeypressEvents, type Key } from 'node:readline';
import { ApiConnectionError, ApiError } from '../lib/http-client';
import { OAuthConnectionError } from '../lib/oauth-errors';
import { MissingApiKeyError } from '../lib/client';
import { SessionExpiredError, TokenRefreshError } from '../lib/workos';
import {
  ORGANIZATION_SELECTION_REQUIRED_PREFIX,
  WEB_ANALYTICS_UNAVAILABLE_PREFIX,
  WORKSPACE_ACCESS_REVOKED_PREFIX,
} from '../constants/http';
import { renderTrafficWatch, type TrafficChart } from './traffic-watch-chart';
import { trafficSources, type TrafficSnapshot, type TrafficSource, type TrafficWindow } from './traffic-watch-data';
import { ApiResponseDecodeError } from './parse-api-response';

type WatchOptions = {
  projectId: string;
  source: TrafficSource;
  days: TrafficWindow;
  chart: TrafficChart;
  intervalMs: number;
  load: (source: TrafficSource, days: TrafficWindow, signal: AbortSignal) => Promise<TrafficSnapshot>;
};

export async function watchTraffic({ projectId, source, days, chart, intervalMs, load }: WatchOptions): Promise<void> {
  const { stdin, stdout } = process;
  const stopping = new AbortController();
  let request: AbortController | undefined;
  let snapshot: TrafficSnapshot | undefined;
  let selectedDay: string | undefined;
  let issue: string | undefined;
  let nextAt: number | undefined;
  let rateLimitUntil = 0;
  let failures = 0;
  let paused = false;
  let previousFrame = '';

  const render = () => {
    if (stopping.signal.aborted) return;
    const now = new Date();
    const wait = nextAt === undefined ? '' : ` · Next in ${Math.max(1, Math.ceil((nextAt - now.getTime()) / 1000))}s`;
    const state = issue ? (snapshot ? 'Stale' : 'Unavailable') : snapshot ? 'Live' : 'Loading';
    const status = request ? (snapshot ? 'Refreshing' : 'Loading') : paused ? (issue ? `Paused · ${state}` : 'Paused') : state + wait;
    const frame = renderTrafficWatch({
      projectId, source, days, chart, snapshot, selectedDay, status, issue,
      width: stdout.columns || 80, height: stdout.rows || 24, now,
    });
    if (frame === previousFrame) return;
    previousFrame = frame;
    stdout.write(`\x1b[H${frame.replaceAll('\r\n', '\x1b[K\r\n')}\x1b[J`);
  };

  const refresh = async () => {
    if (request || stopping.signal.aborted) return;
    if (Date.now() < rateLimitUntil) {
      issue ??= 'Notra API rate limit';
      nextAt = rateLimitUntil;
      render();
      return;
    }
    const active = new AbortController();
    request = active;
    nextAt = undefined;
    render();
    try {
      const result = await load(source, days, active.signal);
      if (request !== active) return;
      snapshot = result;
      if (selectedDay && !result.points.some((point) => point.day === selectedDay)) selectedDay = undefined;
      failures = 0;
      issue = undefined;
      nextAt = Date.now() + intervalMs;
    } catch (error) {
      if (request !== active) return;
      const now = Date.now();
      const problem = refreshProblem(error, now);
      issue = problem.message;
      if (problem.retry) {
        const backoff = Math.min(intervalMs * 2 ** failures++, Math.max(intervalMs, 300_000));
        if (error instanceof ApiError && error.statusCode === 429) {
          rateLimitUntil = Math.max(now + backoff, problem.retryAt ?? 0);
        }
        nextAt = Math.max(now + backoff, rateLimitUntil);
      }
    } finally {
      if (request === active) {
        request = undefined;
        render();
      }
    }
  };

  const cancelRefresh = () => {
    request?.abort();
    request = undefined;
  };
  const switchView = () => {
    cancelRefresh();
    snapshot = undefined;
    selectedDay = undefined;
    issue = undefined;
    failures = 0;
    nextAt = undefined;
    void refresh();
  };
  const stop = (exitCode?: number) => {
    if (exitCode !== undefined) process.exitCode = exitCode;
    stopping.abort();
  };
  const onInterrupt = () => stop(130);
  const onTerminate = () => stop(143);
  const onHangup = () => stop(129);
  const onEnd = () => stop();
  const onResize = () => {
    previousFrame = '';
    render();
  };
  const onKey = (_input: string, key: Key) => {
    if (key.ctrl && key.name === 'c') return onInterrupt();
    if (key.ctrl || key.meta) return;
    if (key.name === 'q') return stop();
    if (key.name === 'r') return void refresh();
    if (key.name === 'p') {
      paused = !paused;
      if (paused) cancelRefresh();
      else if (nextAt !== undefined || !issue) void refresh();
      render();
      return;
    }
    if (key.name === 'd') {
      days = days === 14 ? 7 : 14;
      switchView();
      return;
    }
    const tab = /^[1-3]$/.test(key.name ?? '') ? trafficSources[Number(key.name) - 1] : undefined;
    if (tab && tab !== source) {
      source = tab;
      switchView();
      return;
    }
    const points = snapshot?.points ?? [];
    if (points.length && (key.name === 'left' || key.name === 'right')) {
      const current = points.findIndex((point) => point.day === selectedDay);
      const i = (current < 0 ? points.length - 1 : current) + (key.name === 'left' ? -1 : 1);
      selectedDay = points[Math.max(0, Math.min(i, points.length - 1))]?.day;
      render();
    }
  };

  const wasRaw = stdin.isRaw;
  stdin.setRawMode(true);
  try {
    stdout.write('\x1b[?1049h\x1b[?25l');
    emitKeypressEvents(stdin);
    stdin.on('keypress', onKey).on('end', onEnd).resume();
    stdout.on('resize', onResize);
    process.once('SIGINT', onInterrupt).once('SIGHUP', onHangup).once('SIGTERM', onTerminate);
    const tick = setInterval(() => {
      if (!paused && nextAt !== undefined && Date.now() >= nextAt) void refresh();
      else render();
    }, 250);
    try {
      void refresh();
      await new Promise<void>((resolve) => stopping.signal.addEventListener('abort', () => resolve(), { once: true }));
    } finally {
      clearInterval(tick);
    }
  } finally {
    cancelRefresh();
    process.off('SIGINT', onInterrupt).off('SIGHUP', onHangup).off('SIGTERM', onTerminate);
    stdout.off('resize', onResize);
    stdin.off('keypress', onKey).off('end', onEnd).pause();
    stdin.setRawMode(wasRaw);
    stdout.write('\x1b[?25h\x1b[?1049l');
  }
}

function refreshProblem(error: unknown, now: number): { message: string; retry?: boolean; retryAt?: number } {
  if (error instanceof ApiError) {
    const status = error.statusCode;
    if (status === 429) {
      const until = error.retryAfter?.trim();
      const retryAt = until && /^\d+$/.test(until) ? now + Number(until) * 1000 : Date.parse(until ?? '');
      return { message: 'Notra API rate limit', retry: true, retryAt: Number.isFinite(retryAt) ? retryAt : undefined };
    }
    if (status === 403) {
      const message = error.message.trim().toLowerCase();
      if (message.startsWith(WEB_ANALYTICS_UNAVAILABLE_PREFIX)) return { message: 'Web analytics requires beta access' };
      if (message.startsWith(ORGANIZATION_SELECTION_REQUIRED_PREFIX)) return { message: 'Select a workspace with --org' };
      if (message.startsWith(WORKSPACE_ACCESS_REVOKED_PREFIX)) return { message: 'No access to the selected workspace' };
    }
    if (status === 401) return { message: 'Notra rejected the credentials' };
    if (status === 404) return { message: 'Project or analytics source not found' };
    return { message: `Notra API HTTP ${status}`, retry: status === 408 || status >= 500 };
  }
  if (error instanceof MissingApiKeyError || error instanceof SessionExpiredError || error instanceof TokenRefreshError) {
    return { message: 'Check credentials or run notra auth login' };
  }
  if (error instanceof ApiConnectionError || error instanceof OAuthConnectionError) return { message: 'Connection failed', retry: true };
  if (error instanceof Error && error.name === 'TimeoutError') return { message: 'Request timed out', retry: true };
  if (error instanceof ApiResponseDecodeError) return { message: 'Invalid analytics response' };
  return { message: 'Could not refresh analytics' };
}
