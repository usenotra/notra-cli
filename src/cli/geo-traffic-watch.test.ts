import { expect, test } from 'bun:test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { stripVTControlCharacters } from 'node:util';
import { renderTrafficWatch } from '../utils/traffic-watch-chart';
import { loadTrafficSnapshot, utcDay } from '../utils/traffic-watch-data';
import { HttpClient } from '../lib/http-client';
import { readCliProcess } from '../utils/cli-test';

const cli = ['bun', 'src/run.ts', 'geo', 'traffic', 'watch', 'project_demo'];
const now = new Date('2026-12-02T23:42:00Z');

test('watch requires a terminal before attempting authentication', async () => {
  const result = await readCliProcess(Bun.spawn(cli, { stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' }));
  expect(result.code).toBe(2);
  expect(JSON.parse(result.stdout).error).toContain('requires an interactive terminal');
  expect(result.stderr).toBe('');
});

test('requests daily UTC windows, aggregates AI sources, and distinguishes unconfigured analytics', async () => {
  const seen: string[] = [];
  const server = Bun.serve({
    hostname: '127.0.0.1', port: 0,
    fetch(request) {
      const url = new URL(request.url);
      seen.push(url.pathname + url.search);
      if (url.pathname.endsWith('/mcp')) return Response.json({ configured: false });
      if (url.pathname.endsWith('/web')) return Response.json({ configured: true, points: [] });
      return Response.json({
        configured: true,
        points: [
          { day: '2026-12-02', visitorType: 'crawler', visits: 11 },
          { day: '2026-12-02', visitorType: 'crawler', visits: 8 },
          { day: '2026-12-02', visitorType: 'ai_referral', visits: 3 },
          { day: '2026-12-02', visitorType: 'human', visits: 150 },
          { day: '2026-11-24', visitorType: 'crawler', visits: 900 },
        ],
      });
    },
  });
  try {
    const client = new HttpClient({ baseUrl: server.url.href });
    const { signal } = new AbortController();
    const ai = await loadTrafficSnapshot(client, 'project_demo', 'ai', 7, signal, now);
    expect(ai.points).toHaveLength(7);
    expect(ai.points[0]).toEqual({ day: '2026-11-26', primary: 0, secondary: 0 });
    expect(ai.points[6]).toEqual({ day: '2026-12-02', primary: 19, secondary: 3 });
    const web = await loadTrafficSnapshot(client, 'project_demo', 'web', 14, signal, now);
    expect(web.configured).toBe(true);
    expect(web.points).toHaveLength(14);
    expect(web.points.every((point) => point.primary === 0)).toBe(true);
    const mcp = await loadTrafficSnapshot(client, 'project_demo', 'mcp', 7, signal, now);
    expect(mcp).toMatchObject({ configured: false, points: [] });
    expect(seen).toEqual([
      '/v1/projects/project_demo/geo/traffic/overview?from=2026-11-26&to=2026-12-02',
      '/v1/projects/project_demo/geo/traffic/web?from=2026-11-19&to=2026-12-02',
      '/v1/projects/project_demo/geo/traffic/mcp?from=2026-11-26&to=2026-12-02',
    ]);
  } finally {
    server.stop(true);
  }
});

test('renders a fitted chart, highlights a partial day, and does not mislabel a stale day at midnight', () => {
  const points = Array.from({ length: 14 }, (_, i) => ({
    day: utcDay(new Date(Date.UTC(2026, 10, 19 + i))),
    primary: 100 + i * 11,
    secondary: 50 + i,
  }));
  for (const chart of ['signal', 'bars'] as const) {
    const screen = {
      source: 'web', days: 14, chart, selectedDay: utcDay(now),
      status: 'Live', width: 42, height: 17, now,
      snapshot: { configured: true, points, fetchedAt: now },
    } as const;
    const frame = stripVTControlCharacters(renderTrafficWatch(screen));
    const minimal = stripVTControlCharacters(renderTrafficWatch({ ...screen, selectedDay: undefined, nextIn: 20 }));
    expect(minimal).toContain('Web · 14d');
    expect(minimal).toContain('? keys');
    expect(minimal).not.toMatch(/Visitors|Updated|Next in|┆|─/);
    expect(frame).toContain('243 views today (partial)');
    expect(frame).toContain('Dec 2 · Partial  Views 243  Visitors 63');
    expect(frame).toMatch(chart === 'signal' ? /[\u2801-\u28ff]/ : /[▁-█]/);
    const lines = frame.split('\r\n');
    expect(lines.every((line) => line.length < screen.width)).toBe(true);
    expect(lines.length).toBeLessThan(screen.height);
    const stale = renderTrafficWatch({ ...screen, now: new Date('2026-12-03T00:01:00Z'), status: 'Stale' });
    expect(stale).not.toContain('today');
    expect(stale).not.toContain('Partial');
    expect(stale).toContain('Dec 2');
    for (const [source, count] of [['ai', 'AI referrals 63'], ['mcp', 'Errors 63']] as const) {
      const narrow = stripVTControlCharacters(renderTrafficWatch({ ...screen, source })).split('\r\n');
      expect(narrow.join('\n')).toContain(count);
      expect(narrow.every((line) => line.length < screen.width)).toBe(true);
      expect(narrow.length).toBeLessThan(screen.height);
    }
  }
});

test('fits axis ticks to a steep but non-round traffic peak', () => {
  for (const chart of ['signal', 'bars'] as const) {
    const frame = stripVTControlCharacters(renderTrafficWatch({
      source: 'ai', chart, days: 7, status: 'Live', now,
      width: 104, height: 27, snapshot: {
        configured: true, fetchedAt: now,
        points: Array.from({ length: 7 }, (_, i) => ({
          day: utcDay(new Date(Date.UTC(2026, 10, 26 + i))),
          primary: i === 3 ? 41_063 : 3_000, secondary: 0,
        })),
      },
    }));
    expect(frame.split('\r\n')[3]).toMatch(/^\s*48K /);
    expect(frame).toContain('24K');
  }
});

const ptyTest = process.platform === 'win32' ? test.skip : test;
ptyTest('refreshes in a PTY, keeps stale data, handles keys and rate limits, and restores the screen', async () => {
  let webRequests = 0;
  let mcpRequests = 0;
  let oauthRequests = 0;
  let outageAt = 0;
  let retryAt = 0;
  let enterRetry!: () => void;
  let finishRetry!: () => void;
  const retryEntered = new Promise<void>((resolve) => { enterRetry = resolve; });
  const retryReleased = new Promise<void>((resolve) => { finishRetry = resolve; });
  const requests: URL[] = [];
  const server = Bun.serve({
    hostname: '127.0.0.1', port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === '/oauth2/token') {
        oauthRequests++;
        if (oauthRequests === 1) return Response.json({ error: 'maintenance' }, { status: 503 });
        return Response.json({ access_token: 'refreshed-access', refresh_token: 'refreshed-test', expires_in: 3600 });
      }
      requests.push(url);
      const day = url.searchParams.get('to')!;
      if (url.pathname.endsWith('/web')) {
        webRequests++;
        if (webRequests === 2) {
          outageAt = Date.now();
          return Response.json({ error: 'Synthetic outage' }, { status: 503, headers: { 'Retry-After': '6' } });
        }
        if (webRequests === 3) {
          retryAt = Date.now();
          enterRetry();
          await retryReleased;
        }
        return Response.json({ configured: true, points: [{ day, views: webRequests === 1 ? 716 : 735, visitors: 388 }] });
      }
      if (url.pathname.endsWith('/overview')) {
        return Response.json({ configured: true, points: [{ day, visitorType: 'crawler', visits: 221 }] });
      }
      mcpRequests++;
      if (mcpRequests > 1) return Response.json({ error: 'Rate limited' }, { status: 429, headers: { 'Retry-After': '120' } });
      return Response.json({ configured: true, daily: [{ day, toolsCall: 245, errors: 8 }] });
    },
  });
  const decoder = new TextDecoder();
  let output = '';
  await using terminal = new Bun.Terminal({
    cols: 100, rows: 32,
    data(_, bytes) { output += decoder.decode(bytes, { stream: true }); },
  });
  const home = await mkdtemp(join(tmpdir(), 'notra-traffic-watch-'));
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: home, NOTRA_API_KEY: undefined, NO_COLOR: '1', TERM: 'xterm-256color' };
  const screen = () => stripVTControlCharacters(output.split('\x1b[H').at(-1) ?? '');
  async function waitForFrame(text: string | RegExp, timeout = 3500) {
    const end = Date.now() + timeout;
    while (!(typeof text === 'string' ? screen().includes(text) : text.test(screen()))) {
      if (Date.now() >= end) throw new Error(`No "${text}" in screen: ${screen()}`);
      await sleep(20);
    }
  }
  let child: ReturnType<typeof Bun.spawn> | undefined;
  try {
    const config = await readCliProcess(Bun.spawn(['bun', 'src/run.ts', 'config', 'path', '--json'], {
      env, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
    }));
    expect(config.code).toBe(0);
    await writeFile(JSON.parse(config.stdout).path, JSON.stringify({
      accessToken: 'test-expired', refreshToken: 'test-refresh', accessTokenExpiresAt: 0,
      authClientId: 'client_test', authIssuer: server.url.origin,
    }));
    child = Bun.spawn([...cli, '--base-url', server.url.href, '--poll-interval', '5'], { terminal, env });
    await waitForFrame('Notra sign-in temporarily unavailable');
    await waitForFrame('716 views today (partial)', 7000);
    expect(oauthRequests).toBe(2);
    expect(output).toContain('\x1b[?1049h\x1b[?25l');
    expect(output.replace(/\x1b\[[\d;]*m/g, '')).toContain('716 views today (partial)\x1b[K');
    terminal.write('?');
    await waitForFrame('? hide keys');
    expect(screen()).toContain('1 Web  2 AI traffic  3 MCP');
    expect(screen()).toContain('Updated');
    terminal.write('?');
    await waitForFrame('? keys');
    expect(screen()).not.toContain('Updated');
    terminal.write('r');
    await waitForFrame('Notra API HTTP 503');
    expect(screen()).toContain('Stale');
    expect(screen()).toContain('716 views today (partial)');
    terminal.write('rr');
    await waitForFrame('Refreshing', 7500);
    await retryEntered;
    expect(retryAt - outageAt).toBeGreaterThanOrEqual(5950);
    terminal.write('p');
    await waitForFrame('Paused · Stale');
    terminal.write('p');
    await waitForFrame('735 views today (partial)');
    finishRetry();

    terminal.write('p');
    await waitForFrame('Paused');
    terminal.write('2');
    await waitForFrame('221 crawler visits today (partial)');
    expect(screen()).toContain('Paused');
    terminal.write('\x1b[D');
    await waitForFrame('Crawler visits 0');
    terminal.write('\x1b');
    await waitForFrame(/^(?![\s\S]*Crawler visits 0)AI traffic · 14d/);
    terminal.write('d');
    await waitForFrame('AI traffic · 7d');
    await waitForFrame('221 crawler visits today (partial)');
    const lastWindow = requests.at(-1)!.searchParams;
    expect(Date.parse(lastWindow.get('to')!) - Date.parse(lastWindow.get('from')!)).toBe(6 * 86_400_000);

    terminal.write('3');
    await waitForFrame('245 tool calls today (partial)');
    terminal.write('r');
    await waitForFrame('Notra API rate limit');
    terminal.write('pr');
    await waitForFrame(/Next in (?:11[5-9]|120)s/);
    terminal.write('1r');
    await waitForFrame('No data loaded');
    expect(webRequests).toBe(4);
    expect(mcpRequests).toBe(2);

    terminal.resize(35, 12);
    child.kill('SIGWINCH');
    await waitForFrame('Enlarge terminal');
    terminal.resize(100, 32);
    child.kill('SIGWINCH');
    await waitForFrame('No data loaded');
    terminal.write('q');
    expect(await child.exited).toBe(0);
    expect(output).toContain('\x1b[?25h\x1b[?1049l');
  } finally {
    finishRetry();
    if (child?.exitCode === null) child.kill('SIGKILL');
    await child?.exited;
    server.stop(true);
    await rm(home, { recursive: true, force: true });
  }
}, 26000);
