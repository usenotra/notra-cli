import { NotraCommand } from '../../base-command';
import { clearConfigValue, clearStoredAuth, getAllConfig } from '../../lib/config';
import { revokeRefreshToken } from '../../lib/workos';
import { withAuthLock } from '../../utils/auth-lock';

export default class AuthLogout extends NotraCommand {
  static override description = 'End this device’s CLI sign-in and clear local credentials.';
  static override examples = ['<%= config.bin %> auth logout'];

  protected override requiresFreshAccessToken = false;

  public async run(): Promise<void> {
    await this.parse(AuthLogout);

    const result = await withAuthLock(async () => {
      const { accessToken, refreshToken, authIssuer, authClientId, apiKey } = getAllConfig();
      if (!accessToken && !refreshToken && !apiKey) return 'no-op';
      let revoked = false;
      if (refreshToken && authIssuer && authClientId) {
        revoked = await revokeRefreshToken(authIssuer, authClientId, refreshToken).catch(() => false);
      }
      clearStoredAuth();
      if (apiKey) clearConfigValue('api-key');
      if (!accessToken && !refreshToken) return 'local-only';
      return revoked ? 'revoked' : 'failed';
    });
    if (result === 'failed') {
      throw new Error('Cleared local credentials, but could not confirm logout on the server. Disconnect the CLI in Settings > Account to stop token refreshes on all devices.');
    }
    if (this.emitJson()) {
      this.printJson({ status: result === 'no-op' ? 'no-op' : 'cleared', revocation: result });
    } else if (result === 'revoked') {
      this.printSuccess('Signed out of the CLI on this device. Issued access tokens can still work until they expire. API keys are unchanged.');
    } else if (result === 'local-only') {
      this.printSuccess('Removed the local API key without revoking it on the server.');
    } else {
      this.log('No credentials were stored.');
    }
  }
}
