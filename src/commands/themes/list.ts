import { Flags } from '../../cli/core';
import { LocalCommand } from '../../cli/local-command';
import { DEFAULT_THEME_REGISTRY } from '../../constants/themes';
import { renderJson, renderTable } from '../../utils/output';
import { fetchThemeIndex } from '../../utils/themes';
import { CLI } from '../../utils/cli-command';

export default class ThemesList extends LocalCommand {
  static override description = 'List the themes in a themes registry. No login required.';
  static override examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> --registry https://themes.example.com/r --json',
  ];

  static override flags = {
    registry: Flags.string({
      description: `Registry base URL. Defaults to ${DEFAULT_THEME_REGISTRY}.`,
      default: DEFAULT_THEME_REGISTRY,
      helpValue: '<url>',
    }),
    json: Flags.boolean({ description: 'Print the registry index as JSON.' }),
  };

  public async run(): Promise<void> {
    const { flags } = await this.parse(ThemesList);
    const index = await fetchThemeIndex(flags.registry);
    if (flags.json) {
      this.log(renderJson(index));
      return;
    }
    this.log(renderTable(index.items, {
      columns: [
        { header: 'Name', get: (item) => item.name },
        { header: 'Version', get: (item) => item.version },
        { header: 'Title', get: (item) => item.title },
        { header: 'Kinds', get: (item) => item.kinds.join(', ') },
      ],
      empty: 'No themes in this registry.',
    }));
    if (index.items.length > 0) this.log(`\nAdd one with \`${CLI} themes add <name>\`.`);
  }
}