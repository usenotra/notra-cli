import { NOTRA_API_KEY_ENV_VAR, NOTRA_ORGANIZATION_ID_ENV_VAR } from '../constants/config';
import type { ClientOverrides } from '../types/client';
import { getApiKey, getConfigValue, getStoredAuth } from './config';

export class MissingApiKeyError extends Error {
  constructor() {
    super('Not signed in.');
    this.name = 'MissingApiKeyError';
  }
}

export type CredentialSource = 'flag' | 'env' | 'oauth' | 'config';

export function resolveCredential(overrides: ClientOverrides = {}): { token: string; source: CredentialSource } | undefined {
  if (overrides.apiKey !== undefined) return { token: overrides.apiKey, source: 'flag' };
  const env = process.env[NOTRA_API_KEY_ENV_VAR];
  if (env !== undefined) return { token: env, source: 'env' };
  const accessToken = getStoredAuth()?.accessToken;
  if (accessToken !== undefined) return { token: accessToken, source: 'oauth' };
  const key = getApiKey();
  if (key !== undefined) return { token: key, source: 'config' };
}

export function resolveBearerToken(overrides: ClientOverrides = {}): string | undefined {
  return resolveCredential(overrides)?.token;
}

// Precedence: --org (alias --organization-id), then NOTRA_ORGANIZATION_ID, then the
// persisted `organization-id` config value. Each may hold a workspace ID or slug;
// the API resolves it. Empty values count as unset.
export function resolveOrganizationId(overrides: ClientOverrides = {}): string | undefined {
  const candidates = [
    overrides.organizationId,
    process.env[NOTRA_ORGANIZATION_ID_ENV_VAR],
    getConfigValue('organization-id'),
  ];
  return candidates.map((value) => value?.trim()).find((value) => Boolean(value));
}

export function usesOAuthSession(overrides: ClientOverrides = {}): boolean {
  return resolveCredential(overrides)?.source === 'oauth';
}
