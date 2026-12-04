import { Args, Flags } from '@oclif/core';
import * as z from 'zod';
import { NotraCommand } from '../../../base-command';
import { apiResponseDecoder } from '../../../utils/parse-api-response';

const competitorShareSchema = z.object({
  configured: z.boolean(),
  points: z.array(z.object({ brand: z.string(), mentions: z.number(), trend: z.unknown().optional() })),
  timeseries: z.array(z.looseObject({ brand: z.string() })),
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
    const response = await this.geo().request(
      'GET',
      `/v1/projects/${encodeURIComponent(args.projectId)}/geo/visibility/competitor-share`,
      { query: { days: flags.days, from: flags.from, to: flags.to } },
    );

    if (!flags.summary && !flags.brand?.length && flags.limit === undefined && !flags['include-trends']) {
      this.printJson(response);
      return;
    }

    const { configured, points, timeseries, organization } = apiResponseDecoder(competitorShareSchema, 'competitor share')(response);
    const totalMentions = points.reduce((total, point) => total + point.mentions, 0);
    const share = (mentions: number) => totalMentions ? Math.round(mentions / totalMentions * 10_000) / 10_000 : 0;
    const brands = new Set(flags.brand?.map((brand) => brand.toLowerCase()));
    const ranked = points.filter(({ brand }) => !brands.size || brands.has(brand.toLowerCase()))
      .sort((left, right) => right.mentions - left.mentions)
      .slice(0, flags.limit ?? 10);
    const otherMentions = totalMentions - ranked.reduce((total, point) => total + point.mentions, 0);
    const returned = new Set(ranked.map(({ brand }) => brand));
    this.printJson({
      configured,
      totalBrands: points.length,
      totalMentions,
      points: ranked.map(({ brand, mentions, trend }) => ({
        brand, mentions, share: share(mentions), ...(flags['include-trends'] ? { trend } : {}),
      })),
      otherBrands: { count: points.length - ranked.length, mentions: otherMentions, share: share(otherMentions) },
      ...(flags['include-trends'] ? { timeseries: timeseries.filter(({ brand }) => returned.has(brand)) } : {}),
      organization,
    });
  }
}
