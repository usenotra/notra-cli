import { Args, Flags } from '@oclif/core';
import * as z from 'zod';
import { NotraCommand } from '../../../base-command';
import { apiResponseDecoder } from '../../../utils/parse-api-response';

const competitorShareSchema = z.object({
  configured: z.boolean(),
  timeseries: z.array(z.looseObject({ brand: z.string(), day: z.string(), mentions: z.number() })),
  organization: z.unknown(),
});

export default class GeoVisibilityCompetitorShare extends NotraCommand {
  static override description = 'Get GEO share of voice across tracked brands.';

  static override args = {
    projectId: Args.string({ description: 'GEO project ID.', required: true }),
  };

  static override flags = {
    days: Flags.integer({ description: 'Rolling window size in days.', min: 1, max: 365 }),
    from: Flags.string({ description: 'Start date in YYYY-MM-DD format.' }),
    to: Flags.string({ description: 'End date in YYYY-MM-DD format.' }),
    summary: Flags.boolean({ description: 'Show the leading brands and their share of mentions.' }),
    brand: Flags.string({ description: 'Summarize only this brand. Repeat for several.', multiple: true }),
    limit: Flags.integer({ description: 'Limit brands in the summary (default 10).', min: 1, max: 50 }),
    'include-trends': Flags.boolean({ description: 'Include daily trends for the summarized brands.' }),
  };

  public async run(): Promise<void> {
    const { args, flags } = await this.parse(GeoVisibilityCompetitorShare);
    const response = await this.authenticatedApi().request(
      'GET',
      `/v1/projects/${encodeURIComponent(args.projectId)}/geo/visibility/competitor-share`,
      { query: { days: flags.days, from: flags.from, to: flags.to } },
    );

    if (!flags.summary && !flags.brand?.length && flags.limit === undefined && !flags['include-trends']) {
      this.printJson(response);
      return;
    }

    const { configured, timeseries, organization } = apiResponseDecoder(competitorShareSchema, 'competitor share')(response);
    const totals = new Map<string, number>();
    const daily = new Map<string, { mentions: number; byBrand: Map<string, number> }>();
    let totalMentions = 0;
    for (const { brand, day, mentions } of timeseries) {
      totals.set(brand, (totals.get(brand) ?? 0) + mentions);
      totalMentions += mentions;
      if (flags['include-trends']) {
        const bucket = daily.get(day) ?? { mentions: 0, byBrand: new Map<string, number>() };
        bucket.mentions += mentions;
        bucket.byBrand.set(brand, (bucket.byBrand.get(brand) ?? 0) + mentions);
        daily.set(day, bucket);
      }
    }
    const share = (mentions: number, total: number) => total ? Math.round(mentions / total * 10_000) / 10_000 : 0;
    const brands = new Set(flags.brand?.map((brand) => brand.toLowerCase()));
    const ranked = [...totals].filter(([brand]) => !brands.size || brands.has(brand.toLowerCase()))
      .sort(([leftBrand, left], [rightBrand, right]) => right - left || leftBrand.localeCompare(rightBrand))
      .slice(0, flags.limit ?? 10);
    const otherMentions = totalMentions - ranked.reduce((total, [, mentions]) => total + mentions, 0);
    const returned = new Set(ranked.map(([brand]) => brand));
    const days = [...daily].sort(([left], [right]) => left.localeCompare(right));
    this.printJson({
      configured,
      totalBrands: totals.size,
      totalMentions,
      points: ranked.map(([brand, mentions]) => ({
        brand, mentions, share: share(mentions, totalMentions),
        ...(flags['include-trends'] ? {
          trend: days.map(([day, bucket]) => ({ day, value: share(bucket.byBrand.get(brand) ?? 0, bucket.mentions) })),
        } : {}),
      })),
      otherBrands: { count: totals.size - ranked.length, mentions: otherMentions, share: share(otherMentions, totalMentions) },
      ...(flags['include-trends'] ? { timeseries: timeseries.filter(({ brand }) => returned.has(brand)) } : {}),
      organization,
    });
  }
}
