import { Flags } from '@oclif/core';
import { setEnvFileValue } from './env-file';

export const GEO_TOKEN_ENV = 'NOTRA_GEO_TOKEN';

export const geoTokenEnvFileFlag = Flags.string({
  description: `Write the token to this env file as ${GEO_TOKEN_ENV} instead of printing it. Replaces an existing ${GEO_TOKEN_ENV} line.`,
  exclusive: ['show-token'],
});

/** Saves the issued token to an env file; the token is never printed. */
export async function saveGeoTokenToEnvFile(
  response: unknown,
  filePath: string,
  projectId?: string,
): Promise<void> {
  const token = typeof response === 'object' && response !== null
    ? Reflect.get(response, 'token') : undefined;
  if (typeof token !== 'string' || token === '') {
    throw new Error('The API did not return a tracking token.');
  }
  try {
    await setEnvFileValue(filePath, GEO_TOKEN_ENV, token);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const project = projectId ? ` --project ${projectId}` : '';
    throw new Error(
      `Could not write ${filePath}: ${reason}. Run \`notra geo traffic token${project} --env-file <path>\` to save the current token.`,
    );
  }
}
