import * as z from 'zod';
import { createApiCommand } from '../../cli/api-command';
import { nonEmptyBody, operationBodySchema } from '../../schemas/api-command';
import { clearEmpty, success } from '../../utils/content-output';

export default createApiCommand('updateBrandIdentity', {
  description: 'Update a brand identity. An empty value clears an optional text field.',
  bodySchema: nonEmptyBody(
    operationBodySchema('updateBrandIdentity').extend({ websiteUrl: z.url().optional() }).strict(),
  ),
  flagAliases: { 'tone-profile': ['tone'], 'is-default': ['default'] },
  body: (body) => clearEmpty(body, ['companyName', 'companyDescription', 'customTone', 'customInstructions', 'audience']),
  render: (result) => success(`Updated brand identity ${(result as { brandIdentity: { id: string } }).brandIdentity.id}.`),
});
