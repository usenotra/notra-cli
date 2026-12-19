import * as z from "zod";
import type { Organization } from "../types/common";

export const organizationSchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    logo: z.string().nullable(),
  })
  .passthrough() satisfies z.ZodType<Organization>;
