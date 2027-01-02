import { operationBodySchema } from './api-command';

export const updateAutopilotSettingsRequestSchema = operationBodySchema('updateAutopilotSettings')
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one Autopilot setting to update.')
  .refine(
    (body) => !body.resetOnboarding || Object.keys(body).length === 1,
    'Send --reset-onboarding alone, without other settings.',
  );

export const approveAutopilotItemRequestSchema = operationBodySchema('approveAutopilotItem')
  .refine((body) => body.action !== 'send' || body.version !== undefined, {
    message: "Sending a pitch needs --item-version, the pitch's version from `autopilot approvals list`.",
    path: ['version'],
  })
  .refine((body) => body.action !== 'merge' || body.headSha !== undefined, {
    message: 'Merging needs --head-sha, the commit you reviewed. `autopilot approvals list` shows it as headSha.',
    path: ['headSha'],
  })
  .refine((body) => !body.draftOnly || body.action === 'write', {
    message: '--draft-only only works with --action write.',
    path: ['draftOnly'],
  });
