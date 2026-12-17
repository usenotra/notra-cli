import { operationBodySchema } from './api-command';

export const updateSiteSettingsRequestSchema = operationBodySchema('updateSiteSettings')
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one Site setting to change.');
