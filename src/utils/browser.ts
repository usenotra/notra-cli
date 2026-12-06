import { spawn } from 'node:child_process';

export function hasBrowserBridge(browser: string | undefined): boolean {
  if (process.platform === 'win32') return false;
  const [executable] = browserArgs(browser) ?? [];
  return Boolean(executable && /\/(?:\.?vscode-server(?:-insiders)?|\.?cursor-server)\/(?:[^/]+\/)*bin\/helpers\/browser\.sh$/.test(executable));
}

export function openInBrowser(url: string): Promise<boolean> {
  if (process.platform !== 'win32') {
    const [executable, ...args] = browserArgs(process.env.BROWSER) ?? [];
    if (executable) return launch(executable, [...args, url]);
  }
  const cmd =
    process.platform === 'darwin'
      ? { name: 'open', args: [url] }
      : process.platform === 'win32'
        ? { name: 'cmd', args: ['/c', 'start', '""', url] }
        : { name: 'xdg-open', args: [url] };
  return launch(cmd.name, cmd.args);
}

function browserArgs(value: string | undefined): string[] | undefined {
  const args: string[] = [];
  let word: string | undefined;
  let quote: string | undefined;
  const input = value ?? '';
  for (let i = 0; i < input.length; i++) {
    const char = input[i]!;
    if (char === '\\' && quote !== "'") {
      const escaped = input[++i];
      if (escaped === undefined) return;
      word = (word ?? '') + escaped;
    } else if (char === quote) {
      quote = undefined;
    } else if (!quote && (char === '"' || char === "'")) {
      quote = char;
      word ??= '';
    } else if (!quote && /\s/.test(char)) {
      if (word !== undefined) args.push(word);
      word = undefined;
    } else {
      word = (word ?? '') + char;
    }
  }
  if (quote) return;
  if (word !== undefined) args.push(word);
  return args;
}

function launch(name: string, args: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const child = spawn(name, args, { stdio: 'ignore', detached: true });
      child.once('spawn', () => resolve(true));
      child.once('error', () => resolve(false));
      child.unref();
    } catch {
      resolve(false);
    }
  });
}
