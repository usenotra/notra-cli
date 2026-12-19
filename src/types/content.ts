// The fields the terminal renderers read. --json prints the API response as is.
export type Post = {
  id: string;
  title: string;
  slug: string | null;
  markdown: string | null;
  contentType: string;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type BrandIdentity = {
  id: string;
  name: string;
  isDefault: boolean;
  websiteUrl: string;
  companyName: string | null;
  toneProfile: string | null;
  customTone: string | null;
  audience: string | null;
  language: string | null;
  updatedAt: string;
};

export type GenerationJob = {
  id: string;
  status: string;
  postId?: string | null;
  brandIdentityId?: string | null;
  error?: string | null;
  contentType?: string;
  lookbackWindow?: string;
  step?: string | null;
  currentStep?: number;
  totalSteps?: number;
  createdAt?: string;
  updatedAt?: string;
  completedAt?: string | null;
};

export type GenerationJobEvent = {
  type: string;
  message: string;
  createdAt: string;
};

type Integration = {
  id: string;
  displayName: string;
  owner?: string | null;
  repo?: string | null;
  linearTeamName?: string | null;
  linearOrganizationName?: string | null;
};

export type IntegrationsResponse = {
  github: Integration[];
  linear: Integration[];
  slack: unknown[];
};

export type Schedule = {
  id: string;
  name: string;
  outputType: string;
  enabled: boolean;
  autoPublish: boolean;
  updatedAt: string;
  sourceConfig: {
    cron: { frequency: string; hour: number; minute: number; dayOfWeek?: number; dayOfMonth?: number };
  };
};

export type CascadingDeletion = {
  id: string;
  disabledSchedules?: unknown[];
  disabledEvents?: unknown[];
};
