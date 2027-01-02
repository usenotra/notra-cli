import { Flags } from '@oclif/core';
import { input, password } from '@inquirer/prompts';
import { NotraCommand } from '../base-command';
import { DEFAULT_BASE_URL } from '../constants/config';
import { ExitCode } from '../constants/exit';
import { assertBaseUrl } from '../utils/base-url';
import { getConfigPath, setConfigValue } from '../lib/config';

export default class Init extends NotraCommand {
  static override description = 'Configure the CLI with your Notra API key.';
  static override examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> --api-key sk_live_xxx',
  ];

  static override flags = {
    'api-key': Flags.string({
      description: 'Notra API key. Prompts interactively if omitted.',
    }),
    'base-url': Flags.string({
      description: 'Override the API base URL.',
    }),
  };

  protected override requiresFreshAccessToken = false;

  public async run(): Promise<void> {
    const { flags } = await this.parse(Init);

    const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY);
    if (!interactive && !flags['api-key']) {
      this.error('Pass --api-key when there is no terminal to ask in.', { exit: ExitCode.Usage });
    }
    if (flags['base-url'] !== undefined) assertBaseUrl(flags['base-url'], '--base-url');

    const apiKey =
      flags['api-key'] ??
      (await password({
        message: 'Notra API key:',
        mask: '*',
        validate: (v) => (v.length > 0 ? true : 'API key is required.'),
      }));
    const baseUrlInput =
      flags['base-url'] ??
      (interactive ? await input({
        message: `Base URL (press enter for ${DEFAULT_BASE_URL}):`,
        default: DEFAULT_BASE_URL,
      }) : undefined);
    if (baseUrlInput !== undefined) assertBaseUrl(baseUrlInput, 'The base URL');
    setConfigValue('api-key', apiKey);
    if (baseUrlInput && baseUrlInput !== DEFAULT_BASE_URL) {
      setConfigValue('base-url', baseUrlInput);
    }

    const path = getConfigPath();
    if (this.emitJson()) {
      this.printJson({ status: 'configured', path });
      return;
    }
    this.printSuccess(`Saved configuration to ${path}`);
  }
}
