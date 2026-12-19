import * as z from 'zod';
import { OPENAPI_REQUEST_SCHEMAS } from '../constants/openapi';

export function operationBodySchema(id: string): z.ZodObject {
  const schema = OPENAPI_REQUEST_SCHEMAS[id]?.body;
  if (!schema) throw new Error(`No bundled request body for operation: ${id}`);
  const validator = z.fromJSONSchema(schema);
  if (!(validator instanceof z.ZodObject)) {
    throw new Error(`Operation ${id} must have an object request body.`);
  }
  return validator;
}

export function nonEmptyBody<T extends z.ZodType>(schema: T) {
  return schema.refine(
    (body) => Object.values(body as Record<string, unknown>).some((value) => value !== undefined),
    'Provide at least one field to update.',
  );
}

// Validates a body but sends it as given, without the defaults the schema fills in.
export function checkedBody(schema: z.ZodType): z.ZodType {
  return z.unknown().superRefine((body, context) => {
    for (const issue of schema.safeParse(body).error?.issues ?? []) {
      context.addIssue({ code: 'custom', path: issue.path, message: issue.message });
    }
  });
}
