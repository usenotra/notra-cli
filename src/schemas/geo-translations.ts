import { z } from 'zod';

// The interactive --yes confirmation stands in for the API's `confirm` field,
// so it is filled in only when the body leaves it out; an explicit false is
// kept and rejected.
export const translateGeoPromptsRequestSchema = z.strictObject({
  confirm: z.literal(true).default(true),
});
