import { spawn } from 'node:child_process';

export function openInBrowser(url: string): Promise<boolean> {
  const browser = process.env.BROWSER?.trim();
  if (browser && process.platform !== 'win32') {
    return launch(browser, [url]);
  }
  const cmd =
    process.platform === 'darwin'
      ? { name: 'open', args: [url] }
      : process.platform === 'win32'
        ? { name: 'cmd', args: ['/c', 'start', '""', url] }
        : { name: 'xdg-open', args: [url] };
  return launch(cmd.name, cmd.args);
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
