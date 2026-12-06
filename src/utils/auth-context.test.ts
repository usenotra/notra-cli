import { describe, expect, test } from 'bun:test';
import { authContext } from './auth-context';

describe('auth environment detection', () => {
  test.each([
    ['explicit CI beats agent and cloud markers', { CI: 'true', CURSOR_AGENT: '1', NOTRA_CLOUD_SANDBOX: '1' }, false, 'ci'],
    ['GitHub Actions', { CI: 'false', GITHUB_ACTIONS: 'true' }, false, 'ci'],
    ['Azure Pipelines', { TF_BUILD: 'True' }, false, 'ci'],
    ['Jenkins', { JENKINS_URL: 'https://jenkins.example.test' }, false, 'ci'],
    ['TeamCity', { TEAMCITY_VERSION: '2026.1' }, false, 'ci'],
    ['CI=false', { CI: 'false' }, false, 'non-interactive'],
    ['CI=0', { CI: '0' }, false, 'non-interactive'],
    ['cloud beats SSH and a browser bridge', { CLAUDE_CODE_REMOTE_SESSION_ID: 'test', SSH_CLIENT: 'test', BROWSER: '/home/user/.vscode-server/bin/test/bin/helpers/browser.sh' }, true, 'cloud'],
    ['Cursor cloud worker', { CURSOR_AGENT_WORKER_ID: 'test' }, false, 'cloud'],
    ['SSH beats an agent marker', { SSH_CLIENT: 'test', CURSOR_AGENT: '1' }, true, 'ssh'],
    ['bridged browser with a TTY', { SSH_CLIENT: 'test', BROWSER: '/home/user/.vscode-server/bin/test/bin/helpers/browser.sh' }, true, process.platform === 'win32' ? 'ssh' : 'terminal'],
    ['bridged browser without a TTY or agent', { SSH_CLIENT: 'test', BROWSER: '/home/user/.vscode-server/bin/test/bin/helpers/browser.sh' }, false, process.platform === 'win32' ? 'ssh' : 'non-interactive'],
    ['SSH with an ordinary browser', { SSH_CLIENT: 'test', BROWSER: 'firefox --private-window' }, true, 'ssh'],
    ['SSH with a text browser', { SSH_CLIENT: 'test', BROWSER: 'lynx' }, true, 'ssh'],
    ['SSH with no browser', { SSH_CLIENT: 'test', BROWSER: 'none' }, true, 'ssh'],
    ['agent with a TTY', { CURSOR_AGENT: '1' }, true, 'agent'],
    ['OpenCode', { OPENCODE: '1' }, false, 'agent'],
    ['Gemini', { GEMINI_CLI: '1' }, false, 'agent'],
    ['Copilot', { COPILOT_CLI: '1' }, false, 'agent'],
    ['Amp', { AMP_CURRENT_THREAD_ID: 'test' }, false, 'agent'],
    ['Cline', { CLINE_ACTIVE: 'true' }, false, 'agent'],
    ['declared agent', { AI_AGENT: 'test-agent' }, false, 'agent'],
    ['invalid agent declaration', { AI_AGENT: 'not an agent slug' }, false, 'non-interactive'],
  ] as const)('%s → %s', (_label, env, tty, expected) => {
    expect(authContext(tty, env)).toBe(expected);
  });
});
