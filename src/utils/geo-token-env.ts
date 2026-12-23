import { Flags } from '@oclif/core';
import { assertEnvFileWritable, updateEnvFile } from './env-file';
import { sanitizeTerminalText } from './output';
import { CLI } from './cli-command';

export const GEO_TOKEN_ENV = 'NOTRA_GEO_TOKEN';

export const geoTokenEnvFileFlag = Flags.string({
  description: `Write the token to this env file as ${GEO_TOKEN_ENV} instead of printing it. Replaces an existing ${GEO_TOKEN_ENV} line and keeps every other line.`,
  exclusive: ['show-token'],
});

export { assertEnvFileWritable };

function tokenFrom(response: unknown): string {
  const token = typeof response === 'object' && response !== null
    ? Reflect.get(response, 'token') : undefined;
  if (typeof token !== 'string' || token === '') {
    throw new Error('The API did not return a tracking token.');
  }
  return token;
}

/**
 * Issues or rotates the token while the env file is locked, then saves it
 * there; the token is never printed. The request only runs once the file is
 * known to be writable. Issuing returns the current token, so a failed save
 * can be repeated with `token`; after a rotation the message says the old
 * tokens are already revoked.
 */
export async function saveGeoTokenToEnvFile(
  filePath: string,
  request: () => Promise<unknown>,
  options: { projectId?: string; rotated: boolean },
): Promise<{ readableByOthers: boolean }> {
  let requested = false;
  try {
    return await updateEnvFile(filePath, GEO_TOKEN_ENV, async () => {
      const response = await request();
      requested = true;
      return tokenFrom(response);
    });
  } catch (error) {
    if (!requested) throw error;
    const reason = error instanceof Error ? error.message : String(error);
    const project = options.projectId ? ` --project ${options.projectId}` : '';
    const rotated = options.rotated
      ? ' The token WAS rotated and the old tokens no longer work, so do not rotate again.'
      : '';
    throw new Error(
      `Could not write ${sanitizeTerminalText(filePath)}: ${reason}.${rotated} Run \`${CLI} geo traffic token${project} --save-env <path>\` to save the current token.`,
    );
  }
}
