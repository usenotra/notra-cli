import * as z from 'zod';

const SCHEDULE_FREQUENCIES = ['daily', 'weekly', 'monthly', 'custom'] as const;
const CONTENT_TYPES = ['changelog', 'blog_post', 'linkedin_post', 'twitter_post', 'image'] as const;
const LOOKBACK_WINDOWS = ['current_day', 'yesterday', 'last_7_days', 'last_14_days', 'last_30_days'] as const;
const PUBLISH_DESTINATIONS = ['webflow', 'framer', 'custom'] as const;

const scheduleCronSchema = z
  .object({
    frequency: z.enum(SCHEDULE_FREQUENCIES),
    hour: z.int().min(0).max(23),
    minute: z.int().min(0).max(59),
    dayOfWeek: z.int().min(0).max(6).optional(),
    dayOfMonth: z.int().min(1).max(31).optional(),
    intervalDays: z.int().min(2).max(90).optional(),
    anchorDate: z.iso.date().optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
  })
  .strict()
  .superRefine((cron, ctx) => {
    if (cron.frequency === 'weekly' && cron.dayOfWeek === undefined) {
      ctx.addIssue({ code: 'custom', path: ['dayOfWeek'], message: 'dayOfWeek is required for weekly schedules.' });
    }
    if (cron.frequency === 'monthly' && cron.dayOfMonth === undefined) {
      ctx.addIssue({ code: 'custom', path: ['dayOfMonth'], message: 'dayOfMonth is required for monthly schedules.' });
    }
    if (cron.frequency === 'custom' && cron.intervalDays === undefined) {
      ctx.addIssue({ code: 'custom', path: ['intervalDays'], message: 'intervalDays is required for custom schedules.' });
    }
    if (cron.frequency !== 'weekly' && cron.dayOfWeek !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['dayOfWeek'], message: 'dayOfWeek is only allowed for weekly schedules.' });
    }
    if (cron.frequency !== 'monthly' && cron.dayOfMonth !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['dayOfMonth'], message: 'dayOfMonth is only allowed for monthly schedules.' });
    }
    if (cron.frequency !== 'custom' && cron.intervalDays !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['intervalDays'], message: 'intervalDays is only allowed for custom schedules.' });
    }
    if (cron.frequency !== 'custom' && cron.anchorDate !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['anchorDate'], message: 'anchorDate is only allowed for custom schedules.' });
    }
  });

const integrationIdsSchema = z.array(z.string().trim().min(1));
const notifySchema = z
  .object({
    slack: z.boolean(),
    email: z.boolean(),
    slackFullText: z.boolean().optional(),
  })
  .strict();
const siteSchema = z
  .object({
    siteId: z.string().trim().min(1),
    autoMerge: z.boolean().optional(),
  })
  .strict();
const outputConfigFields = {
  publishDestination: z.enum(PUBLISH_DESTINATIONS),
  brandVoiceId: z.string().trim().min(1),
  instructions: z.string().trim().min(1).max(2000),
  notify: notifySchema,
  site: siteSchema,
};

export const createScheduleRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    sourceType: z.literal('cron'),
    sourceConfig: z.object({ cron: scheduleCronSchema }).strict(),
    targets: z
      .object({
        repositoryIds: integrationIdsSchema.optional(),
        linearIntegrationIds: integrationIdsSchema.optional(),
      })
      .strict()
      .refine(
        (targets) =>
          (targets.repositoryIds?.length ?? 0) > 0 ||
          (targets.linearIntegrationIds?.length ?? 0) > 0,
        {
          message: 'Select at least one GitHub or Linear integration.',
          path: ['repositoryIds'],
        },
      ),
    outputType: z.enum(CONTENT_TYPES),
    outputConfig: z
      .object({
        publishDestination: outputConfigFields.publishDestination.optional(),
        brandVoiceId: outputConfigFields.brandVoiceId.optional(),
        instructions: outputConfigFields.instructions.optional(),
        notify: outputConfigFields.notify.optional(),
        site: outputConfigFields.site.optional(),
      })
      .strict()
      .optional(),
    enabled: z.boolean(),
    autoPublish: z.boolean().optional(),
    lookbackWindow: z.enum(LOOKBACK_WINDOWS).optional(),
  })
  .strict();

// PATCH merges: omitted fields keep their value, and null clears an output setting.
export const updateScheduleRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    sourceType: z.literal('cron').optional(),
    sourceConfig: z.object({ cron: scheduleCronSchema }).strict().optional(),
    targets: z
      .object({
        repositoryIds: integrationIdsSchema.optional(),
        linearIntegrationIds: integrationIdsSchema.optional(),
      })
      .strict()
      .refine(
        (targets) =>
          targets.repositoryIds?.length !== 0 ||
          targets.linearIntegrationIds?.length !== 0,
        {
          message: 'A schedule needs at least one GitHub or Linear integration.',
          path: ['repositoryIds'],
        },
      )
      .optional(),
    outputType: z.enum(CONTENT_TYPES).optional(),
    outputConfig: z
      .object({
        publishDestination: outputConfigFields.publishDestination.nullable().optional(),
        brandVoiceId: outputConfigFields.brandVoiceId.nullable().optional(),
        instructions: outputConfigFields.instructions.nullable().optional(),
        notify: outputConfigFields.notify.nullable().optional(),
        site: outputConfigFields.site.nullable().optional(),
      })
      .strict()
      .nullable()
      .optional(),
    enabled: z.boolean().optional(),
    autoPublish: z.boolean().optional(),
    lookbackWindow: z.enum(LOOKBACK_WINDOWS).optional(),
  })
  .strict()
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Provide at least one field to update.',
  });
