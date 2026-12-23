import { AGENT_LOGIN_TIMEOUT_MS, MILLISECONDS_PER_SECOND } from '../constants/auth';
import { NOTRA_API_KEY_ENV_VAR } from '../constants/config';
import { ExitCode } from '../constants/exit';
import { hasBrowserBridge } from './browser';
import { CLI } from './cli-command';

type AuthContext = 'ci' | 'ssh' | 'cloud' | 'agent' | 'non-interactive' | 'headless' | 'terminal';

const KEY = `\`${NOTRA_API_KEY_ENV_VAR}\``;
const LOGIN = `\`${CLI} auth login\``;
const KEY_DOCS = 'https://www.usenotra.com/docs/api/getting-started#create-an-api-key';
const NO_CHAT = 'Never paste an API key into chat.';

export class AuthGuidanceError extends Error {
  constructor(message: string, readonly guidance: string, readonly exitCode: number = ExitCode.Auth) {
    super(message);
    this.name = 'AuthGuidanceError';
  }
}

export function hasAuthTerminal(): boolean {
  return Boolean(process.stdin.isTTY || process.stdout.isTTY || process.stderr.isTTY);
}

export function authContext(terminal = hasAuthTerminal(), env = process.env): AuthContext {
  const enabled = (value: string | undefined) => value === '1' || value?.toLowerCase() === 'true';
  const ci = env.CI?.trim().toLowerCase();
  if (
    (ci && ci !== 'false' && ci !== '0') || enabled(env.GITHUB_ACTIONS) ||
    enabled(env.TF_BUILD) || env.JENKINS_URL || env.TEAMCITY_VERSION
  ) return 'ci';
  if (
    enabled(env.CLAUDE_CODE_REMOTE) || env.CLAUDE_CODE_REMOTE_SESSION_ID ||
    enabled(env.CURSOR_BACKGROUND_AGENT) || env.CURSOR_AGENT_WORKER_ID || env.CURSOR_WORKER_POOL_NAME ||
    enabled(env.CODEX_CLOUD) || enabled(env.NOTRA_CLOUD_SANDBOX)
  ) return 'cloud';
  const bridgedBrowser = hasBrowserBridge(env.BROWSER);
  if (!bridgedBrowser && (env.SSH_CONNECTION || env.SSH_CLIENT || env.SSH_TTY)) return 'ssh';
  if (
    enabled(env.CURSOR_AGENT) || enabled(env.CLAUDE_CODE_CHILD_SESSION) || enabled(env.CLAUDECODE) ||
    (enabled(env.CODEX_CI) && (env.CODEX_THREAD_ID?.trim() || env.CODEX_SESSION_ID?.trim())) ||
    [env.OPENCODE, env.KILO, env.GEMINI_CLI, env.QWEN_CODE, env.COPILOT_CLI].some(enabled) ||
    env.ANTIGRAVITY_AGENT?.trim() || env.AMP_CURRENT_THREAD_ID?.trim() ||
    env.CLINE_ACTIVE === 'true' || env.OPENCLAW_SHELL === 'exec' || /^[a-z0-9][a-z0-9._-]{0,63}$/i.test(env.AI_AGENT?.trim() ?? '')
  ) return 'agent';
  if (!terminal) return 'non-interactive';
  if (!bridgedBrowser && process.platform === 'linux' && !env.DISPLAY && !env.WAYLAND_DISPLAY && !env.WSL_DISTRO_NAME) return 'headless';
  return 'terminal';
}

export function apiKeyGuidance(context: AuthContext, keyKind: 'api' | 'account' = 'api'): string {
  const key = `Notra ${keyKind === 'account' ? 'account ' : ''}API key (${KEY_DOCS})`;
  const create = `Create a ${key}`;
  switch (context) {
    case 'ci':
      return `${create} and set ${KEY} for this job using your CI secrets.`;
    case 'cloud':
      return `Have the user create a ${key} and set ${KEY} as a sandbox secret. ${NO_CHAT}`;
    case 'agent':
      return `Have the user create a ${key} and set ${KEY} in the environment where Notra runs (as a sandbox secret if running in the cloud). ${NO_CHAT}`;
    default:
      return `${create} and set ${KEY} in the environment where Notra runs (as a sandbox secret if running in the cloud). ${NO_CHAT}`;
  }
}

export const SSH_CALLBACK_GUIDANCE = 'The OAuth callback goes to 127.0.0.1 on the remote host. A browser on your laptop cannot finish sign-in without forwarding the callback port.';

export const AGENT_BROWSER_GUIDANCE = 'Coding agent: keep this command running and give the user the auth URL. They must approve it in a browser that can reach 127.0.0.1 on this machine.';

export function authGuidance(context = authContext(), keyKind: 'api' | 'account' = 'api'): string {
  const key = apiKeyGuidance(context, keyKind);
  switch (context) {
    case 'ssh':
      return `${key}\n${SSH_CALLBACK_GUIDANCE} From an interactive SSH terminal, only use ${LOGIN} with \`--no-browser\` if you can open a browser on the remote host or forward the callback port.`;
    case 'ci':
    case 'cloud':
      return key;
    case 'agent':
      return `When the user can approve it, run ${LOGIN}. It prints an auth URL and waits up to ${AGENT_LOGIN_TIMEOUT_MS / MILLISECONDS_PER_SECOND} seconds. ${AGENT_BROWSER_GUIDANCE}\n${key}`;
    case 'non-interactive':
      return `${key}\nFor browser sign-in, start from an interactive terminal on a machine with a browser.`;
    case 'headless':
      return `${key}\nOnly use ${LOGIN} with \`--no-browser\` if your browser can reach the callback on this machine, for example through a forwarded port.`;
    case 'terminal':
      return `Run ${LOGIN} to sign in with your browser.\nOr use an API key: ${key}`;
  }
}
