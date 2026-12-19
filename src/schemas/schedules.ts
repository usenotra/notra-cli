import type * as z from 'zod';
import type { Schedule } from '../types/content';
import { checkedBody, nonEmptyBody, operationBodySchema } from './api-command';

type Cron = Partial<Schedule['sourceConfig']['cron']> & { intervalDays?: number; anchorDate?: string };
type Targets = { repositoryIds?: unknown[]; linearIntegrationIds?: unknown[] };

// The spec cannot say which cron fields go with which frequency.
function checkCron(cron: Cron | undefined, context: z.RefinementCtx): void {
  if (!cron) return;
  const only = { dayOfWeek: 'weekly', dayOfMonth: 'monthly', intervalDays: 'custom', anchorDate: 'custom' } as const;
  for (const [field, frequency] of Object.entries(only)) {
    const set = cron[field as keyof typeof only] !== undefined;
    if (field !== 'anchorDate' && cron.frequency === frequency && !set) {
      context.addIssue({ code: 'custom', path: ['sourceConfig', 'cron', field], message: `${field} is required for ${frequency} schedules.` });
    }
    if (cron.frequency !== frequency && set) {
      context.addIssue({ code: 'custom', path: ['sourceConfig', 'cron', field], message: `${field} is only allowed for ${frequency} schedules.` });
    }
  }
  const anchor = cron.anchorDate === undefined ? undefined : new Date(`${cron.anchorDate}T00:00:00Z`);
  if (anchor && (Number.isNaN(anchor.getTime()) || anchor.toISOString().slice(0, 10) !== cron.anchorDate)) {
    context.addIssue({ code: 'custom', path: ['sourceConfig', 'cron', 'anchorDate'], message: 'anchorDate must be a calendar date.' });
  }
}

const cronOf = (body: unknown) => (body as { sourceConfig?: { cron?: Cron } }).sourceConfig?.cron;
const targetsOf = (body: unknown) => (body as { targets?: Targets }).targets;

export const createScheduleRequestSchema = checkedBody(
  operationBodySchema('createSchedule').strict().superRefine((body, context) => {
    checkCron(cronOf(body), context);
    const targets = targetsOf(body);
    if (!targets?.repositoryIds?.length && !targets?.linearIntegrationIds?.length) {
      context.addIssue({ code: 'custom', path: ['targets', 'repositoryIds'], message: 'Select at least one GitHub or Linear integration.' });
    }
  }),
);

// PATCH merges: omitted fields keep their value, and null clears an output setting.
export const updateScheduleRequestSchema = checkedBody(
  nonEmptyBody(operationBodySchema('updateSchedule').strict()).superRefine((body, context) => {
    checkCron(cronOf(body), context);
    const targets = targetsOf(body);
    if (targets?.repositoryIds?.length === 0 && targets.linearIntegrationIds?.length === 0) {
      context.addIssue({ code: 'custom', path: ['targets', 'repositoryIds'], message: 'A schedule needs at least one GitHub or Linear integration.' });
    }
  }),
);
