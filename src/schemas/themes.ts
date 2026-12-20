import * as z from 'zod';
import { MAX_THEME_FILES, THEME_NAME_PATTERN } from '../constants/themes';
import type { ThemeRegistryIndex, ThemeRegistryItem } from '../types/themes';

const themeName = z.string().regex(THEME_NAME_PATTERN, 'must be lowercase letters, digits and dashes');

export const themeRegistryIndexSchema = z.object({
  name: z.string().max(200).optional(),
  homepage: z.string().max(2000).optional(),
  items: z.array(z.object({
    name: themeName,
    title: z.string().max(200),
    tag: z.string().max(200).optional(),
    audience: z.string().max(500).optional(),
    kinds: z.array(z.string().max(40)).max(10),
    version: z.string().max(40),
    url: z.string().max(2000).optional(),
  })).max(1000),
}) satisfies z.ZodType<ThemeRegistryIndex>;

export const themeRegistryItemSchema = z.object({
  name: themeName,
  type: z.literal('notra:theme'),
  title: z.string().max(200).optional(),
  description: z.string().max(2000).optional(),
  version: z.string().max(40).optional(),
  files: z.array(z.object({
    path: z.string(),
    target: z.string(),
    content: z.string(),
  })).min(1).max(MAX_THEME_FILES),
}) satisfies z.ZodType<ThemeRegistryItem>;