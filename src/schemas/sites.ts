import { operationBodySchema } from './api-command';

// The interactive --yes confirmation stands in for the API's `confirm` field on
// changes that send visitors elsewhere, so it is filled in only when the body
// leaves it out.
export const updateSiteSettingsRequestSchema = operationBodySchema('updateSiteSettings')
  .refine(
    ({ confirm: _confirm, ...body }) => Object.keys(body).length > 0,
    'Provide at least one Site setting to change.',
  )
  .transform((body) =>
    body.confirm === undefined && (body.hostedSiteEnabled === false || body.frontendOrigin !== undefined)
      ? { ...body, confirm: true as const }
      : body,
  );

export const updateSiteBrandingBodySchema = operationBodySchema('updateSiteBranding').refine(
  ({ revision: _revision, ...body }) => Object.keys(body).length > 0,
  'Provide at least one branding change.',
);
