import { Errors, Flags } from '@oclif/core';
import { createApiCommand } from '../../cli/api-command';
import { ExitCode } from '../../constants/exit';
import { createScheduleRequestSchema } from '../../schemas/schedules';
import { success } from '../../utils/content-output';
import { isRecord } from '../../utils/records';

const CRON_FLAGS = {
  frequency: 'frequency', hour: 'hour', minute: 'minute', 'day-of-week': 'dayOfWeek',
  'day-of-month': 'dayOfMonth', 'interval-days': 'intervalDays', 'anchor-date': 'anchorDate', timezone: 'timezone',
} as const;

export default createApiCommand('createSchedule', {
  description: 'Create a cron-based content-generation schedule from flags or --body-file.',
  bodySchema: createScheduleRequestSchema,
  flags: {
    frequency: Flags.string({ description: 'Cron frequency.', options: ['daily', 'weekly', 'monthly', 'custom'] }),
    hour: Flags.integer({ description: 'Hour (0-23), in --timezone or UTC.', min: 0, max: 23 }),
    minute: Flags.integer({ description: 'Minute (0-59).', min: 0, max: 59 }),
    'day-of-week': Flags.integer({ description: 'Day of week (0-6, required for weekly).', min: 0, max: 6 }),
    'day-of-month': Flags.integer({ description: 'Day of month (1-31, required for monthly).', min: 1, max: 31 }),
    'interval-days': Flags.integer({ description: 'Interval in days (required for custom schedules).', min: 2, max: 90 }),
    'anchor-date': Flags.string({ description: 'Optional anchor date for custom schedules (YYYY-MM-DD).' }),
    timezone: Flags.string({ description: 'IANA time zone for the hour and days. Defaults to UTC.' }),
    repository: Flags.string({ description: 'GitHub integration ID. Repeatable.', multiple: true }),
    'linear-integration': Flags.string({ description: 'Linear integration ID. Repeatable.', multiple: true }),
    'brand-voice': Flags.string({ description: 'Brand identity ID to write in.' }),
    'publish-destination': Flags.string({ hidden: true }),
  },
  flagAliases: { 'body-file': ['config-file'], 'lookback-window': ['lookback'] },
  body: (body, flags) => {
    if (body.sourceType === undefined) body.sourceType = 'cron';
    if (body.enabled === undefined) body.enabled = true;
    const cron = Object.fromEntries(Object.entries(CRON_FLAGS)
      .filter(([flag]) => flags[flag] !== undefined).map(([flag, field]) => [field, flags[flag]]));
    if (Object.keys(cron).length) {
      const current = isRecord(body.sourceConfig) && isRecord(body.sourceConfig.cron) ? body.sourceConfig.cron : {};
      body.sourceConfig = { cron: { ...current, ...cron } };
    }
    const repositories = flags.repository as string[] | undefined;
    const linear = flags['linear-integration'] as string[] | undefined;
    if (repositories?.length || linear?.length) {
      body.targets = {
        ...(isRecord(body.targets) ? body.targets : {}),
        ...(repositories?.length ? { repositoryIds: repositories } : {}),
        ...(linear?.length ? { linearIntegrationIds: linear } : {}),
      };
    } else if (!flags['body-file'] && body.targets === undefined) {
      throw new Errors.CLIError('--repository or --linear-integration is required when --body-file is not used.', { exit: ExitCode.Usage });
    }
    if (flags['brand-voice'] !== undefined) {
      body.outputConfig = { ...(isRecord(body.outputConfig) ? body.outputConfig : {}), brandVoiceId: flags['brand-voice'] };
    }
  },
  render: (result) => {
    const { schedule } = result as { schedule: { id: string; name: string } };
    return success(`Created schedule ${schedule.id} (${schedule.name}).`);
  },
});
