import * as z from 'zod';
import type { HttpClient } from '../lib/http-client';
import { apiResponseDecoder } from './parse-api-response';

export const trafficSources = ['web', 'ai', 'mcp'] as const;
export type TrafficSource = typeof trafficSources[number];
export type TrafficWindow = 7 | 14;
export type TrafficDay = { day: string; primary: number; secondary: number };
export type TrafficSnapshot = { configured: boolean; points: TrafficDay[]; fetchedAt: Date };

export const trafficLabels = {
  web: { tab: 'Web', primary: 'Views', secondary: 'Visitors' },
  ai: { tab: 'AI traffic', primary: 'Crawler visits', secondary: 'AI referrals' },
  mcp: { tab: 'MCP', primary: 'Tool calls', secondary: 'Errors' },
} satisfies Record<TrafficSource, { tab: string; primary: string; secondary: string }>;

const count = z.int().nonnegative();
const day = z.iso.date();
const unconfigured = z.object({ configured: z.literal(false) });
const web = z.discriminatedUnion('configured', [
  unconfigured,
  z.object({ configured: z.literal(true), points: z.array(z.object({ day, views: count, visitors: count })) }),
]);
const ai = z.discriminatedUnion('configured', [
  unconfigured,
  z.object({ configured: z.literal(true), points: z.array(z.object({ day, visitorType: z.string(), visits: count })) }),
]);
const mcp = z.discriminatedUnion('configured', [
  unconfigured,
  z.object({ configured: z.literal(true), daily: z.array(z.object({ day, toolsCall: count, errors: count })) }),
]);

const decode = {
  web: apiResponseDecoder(web, 'web analytics response'),
  ai: apiResponseDecoder(ai, 'AI traffic response'),
  mcp: apiResponseDecoder(mcp, 'MCP analytics response'),
};

const endpoints = { web: 'web', ai: 'overview', mcp: 'mcp' } as const;
const dayMs = 86_400_000;
export const utcDay = (date: Date) => date.toISOString().slice(0, 10);

export async function loadTrafficSnapshot(
  client: HttpClient,
  projectId: string,
  source: TrafficSource,
  days: TrafficWindow,
  signal: AbortSignal,
  now = new Date(),
): Promise<TrafficSnapshot> {
  const to = utcDay(now);
  const from = utcDay(new Date(now.getTime() - (days - 1) * dayMs));
  const payload = await client.request('GET', `/v1/projects/${encodeURIComponent(projectId)}/geo/traffic/${endpoints[source]}`, {
    query: { from, to },
    signal,
  });
  const values = new Map<string, TrafficDay>();
  let configured: boolean;

  if (source === 'web') {
    const response = decode.web(payload);
    configured = response.configured;
    if (response.configured) {
      for (const p of response.points) values.set(p.day, { day: p.day, primary: p.views, secondary: p.visitors });
    }
  } else if (source === 'ai') {
    const response = decode.ai(payload);
    configured = response.configured;
    if (response.configured) {
      for (const p of response.points) {
        if (p.visitorType !== 'crawler' && p.visitorType !== 'ai_referral') continue;
        const totals = values.get(p.day) ?? { day: p.day, primary: 0, secondary: 0 };
        if (p.visitorType === 'crawler') totals.primary += p.visits;
        else totals.secondary += p.visits;
        values.set(p.day, totals);
      }
    }
  } else {
    const response = decode.mcp(payload);
    configured = response.configured;
    if (response.configured) {
      for (const p of response.daily) values.set(p.day, { day: p.day, primary: p.toolsCall, secondary: p.errors });
    }
  }

  const points = configured ? Array.from({ length: days }, (_, i) => {
    const day = utcDay(new Date(now.getTime() - (days - 1 - i) * dayMs));
    return values.get(day) ?? { day, primary: 0, secondary: 0 };
  }) : [];
  return { configured, points, fetchedAt: new Date() };
}
