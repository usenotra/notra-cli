import { createHash, randomBytes } from 'node:crypto';
import { Flags } from '@oclif/core';
import chalk from 'chalk';
import ora from 'ora';
import { NotraCommand } from '../../base-command';
import { AGENT_LOGIN_TIMEOUT_MS, MILLISECONDS_PER_SECOND, OAUTH_LOGIN_TIMEOUT_MS } from '../../constants/auth';
import { NOTRA_API_KEY_ENV_VAR } from '../../constants/config';
import { clearConfigValue, getConfigValue, getOAuthRedirectUri, getStoredAuth } from '../../lib/config';
import {
  exchangeAuthorizationCode,
  getAuthorizationUrl,
  getWorkosClientId,
  getOAuthIssuer,
  persistAuthentication,
} from '../../lib/workos';
import { canShowSpinner } from '../../utils/spinner';
import { openInBrowser } from '../../utils/browser';
import { startOAuthCallback } from '../../utils/oauth-callback';
import { withAuthLock } from '../../utils/auth-lock';
import { AGENT_BROWSER_GUIDANCE, apiKeyGuidance, authContext, authGuidance, AuthGuidanceError, hasAuthTerminal, SSH_CALLBACK_GUIDANCE } from '../../utils/auth-context';

export default class AuthLogin extends NotraCommand {
  static override description =
    'Sign in to Notra in your browser using OAuth with PKCE. In CI or a cloud sandbox, set NOTRA_API_KEY instead.';
  static override examples = [
    '<%= config.bin %> auth login',
    '<%= config.bin %> auth login --no-browser',
  ];

  static override flags = {
    'no-browser': Flags.boolean({
      description: 'Print the URL for manual browser sign-in, including when forwarding the callback port over SSH.',
    }),
  };

  protected override requiresFreshAccessToken = false;

  protected override usesNdjson = true;

  public async run(): Promise<void> {
    const { flags } = await this.parse(AuthLogin);
    const terminal = hasAuthTerminal();
    const context = authContext(terminal);
    const manualRemote = (context === 'ssh' || context === 'headless') && terminal && flags['no-browser'];
    if (context !== 'terminal' && context !== 'agent' && !manualRemote) {
      const reason = {
        ci: 'Browser sign-in is disabled in CI.',
        cloud: 'Browser sign-in is unavailable in this cloud sandbox.',
        ssh: 'Browser sign-in does not start automatically over SSH.',
        'non-interactive': 'Browser sign-in is unavailable without an interactive terminal or a detected coding agent.',
        headless: 'No local browser display was detected.',
      }[context];
      throw new AuthGuidanceError(reason, authGuidance(context));
    }
    if (this.hasApiKeyOverride()) {
      throw new AuthGuidanceError(
        'An API key override is set.',
        `To use the API key, run the command you wanted without signing in. For browser sign-in, unset \`${NOTRA_API_KEY_ENV_VAR}\` and omit \`--api-key\` first so saved OAuth credentials can take effect.`,
      );
    }

    const issuer = getOAuthIssuer();
    const state = randomBytes(32).toString('base64url');
    const codeVerifier = randomBytes(32).toString('base64url');
    const timeoutMs = context === 'agent' ? AGENT_LOGIN_TIMEOUT_MS : OAUTH_LOGIN_TIMEOUT_MS;
    const expiresIn = timeoutMs / MILLISECONDS_PER_SECOND;
    const callback = await startOAuthCallback(state, getOAuthRedirectUri(issuer));
    const json = this.emitJson();
    const useSpinner = !json && context !== 'agent' && canShowSpinner();
    let spinner: ReturnType<typeof ora> | undefined;
    try {
      const clientId = await getWorkosClientId(callback.redirectUri);
      const authorizationUrl = getAuthorizationUrl({
        clientId,
        redirectUri: callback.redirectUri,
        state,
        nonce: randomBytes(32).toString('base64url'),
        codeChallenge: createHash('sha256').update(codeVerifier).digest('base64url'),
      });

      const keyGuidance = apiKeyGuidance(context);
      const guidance = [
        ...(context === 'ssh' ? [SSH_CALLBACK_GUIDANCE] : []),
        context === 'agent'
          ? AGENT_BROWSER_GUIDANCE
          : 'Open the auth URL in a browser that can reach the callback on this machine.',
        `Waiting up to ${expiresIn} seconds for approval.`,
        ...(!manualRemote ? [`Or stop this command and use an API key: ${keyGuidance}`] : []),
      ];
      callback.startTimeout(timeoutMs);
      if (json) {
        this.printJson({
          status: 'pending',
          flow: 'authorization_code',
          authorizationUrl,
          expiresIn,
          guidance: manualRemote ? [keyGuidance, ...guidance] : guidance,
        });
      } else {
        if (manualRemote) this.log(keyGuidance);
        this.log(`${chalk.bold('Auth URL:')} ${chalk.cyan(authorizationUrl)}`);
        for (const line of guidance) this.log(line);
        if (context === 'terminal' && !flags['no-browser'] && !await openInBrowser(authorizationUrl)) {
          this.log(chalk.yellow('Could not open the browser automatically. Open the auth URL manually.'));
        }
      }

      if (useSpinner) spinner = ora({ text: 'Waiting for authorization…', stream: process.stderr }).start();
      const code = await callback.code;
      const authentication = await exchangeAuthorizationCode(clientId, code, callback.redirectUri, codeVerifier);
      spinner?.stop();

      await withAuthLock(() => {
        persistAuthentication(authentication, clientId, issuer);
        if (getConfigValue('api-key')) clearConfigValue('api-key');
      });

      if (json) {
        this.printJson({
          status: 'ready',
          organizationId: getStoredAuth()?.organizationId ?? null,
        });
      } else {
        const who = authentication.user?.email;
        this.printSuccess(who ? `Logged in to Notra as ${who}.` : 'Logged in to Notra.');
      }
    } finally {
      spinner?.stop();
      callback.close();
    }
  }
}
