import { Args } from '@oclif/core';
import { NotraCommand } from '../../base-command';
import { CONFIG_KEYS } from '../../constants/config';
import { setConfigValue } from '../../lib/config';
import { assertBaseUrl } from '../../utils/base-url';
import { withAuthLock } from '../../utils/auth-lock';

export default class ConfigSet extends NotraCommand {
  static override description = 'Set a CLI configuration value.';
  static override examples = [
    '<%= config.bin %> config set api-key sk_live_xxx',
    '<%= config.bin %> config set base-url https://api.usenotra.com',
    '<%= config.bin %> config set organization-id acme',
  ];

  static override args = {
    key: Args.string({
      description: 'Configuration key.',
      required: true,
      options: [...CONFIG_KEYS],
    }),
    value: Args.string({ description: 'Value to store.', required: true }),
  };

  protected override requiresFreshAccessToken = false;

  public async run(): Promise<void> {
    const { args } = await this.parse(ConfigSet);
    if (args.key === 'base-url') assertBaseUrl(args.value, 'base-url');
    await withAuthLock(() => setConfigValue(args.key, args.value));
    if (this.emitJson()) {
      this.printJson({ status: 'set', key: args.key });
      return;
    }
    this.printSuccess(`Set ${args.key}.`);
  }
}
