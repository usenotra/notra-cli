import { operationBodySchema } from './api-command';

export const updateAutopilotSettingsRequestSchema = operationBodySchema('updateAutopilotSettings')
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one Autopilot setting to update.')
  .refine(
    (body) => !body.resetOnboarding || Object.keys(body).length === 1,
    'Send --reset-onboarding alone, without other settings.',
  );
