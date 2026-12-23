import chalk from 'chalk';
import { Args, Command, Errors, Flags } from '../../cli/core';
import { ExitCode } from '../../constants/exit';
import { DEFAULT_THEME_REGISTRY } from '../../constants/themes';
import type { ThemeInstallPlan } from '../../types/themes';
import { confirmAction } from '../../utils/confirm';
import { renderJson, sanitizeTerminalText } from '../../utils/output';
import { resolveSiteSource } from '../../utils/site-source';
import { fetchThemeItem, planThemeInstall, writeThemeInstall } from '../../utils/themes';
import { CLI } from '../../utils/cli-command';

export default class ThemesAdd extends Command {
  static override description = 'Add a theme from a themes registry to a local Notra Sites folder and select it in blog.json. No login required.';
  static override examples = [
    '<%= config.bin %> <%= command.id %> plain',
    '<%= config.bin %> <%= command.id %> https://themes.example.com/r/acme.json',
    '<%= config.bin %> <%= command.id %> plain --source ./hosted-site --no-select',
    '<%= config.bin %> <%= command.id %> plain --dry-run',
  ];

  static override args = {
    theme: Args.string({ description: 'Theme name, or an https:// URL to a theme JSON file.', required: true }),
  };

  static override flags = {
    source: Flags.string({ description: 'Site folder. Defaults to the current directory.', default: '.' }),
    registry: Flags.string({
      description: `Registry base URL. Defaults to ${DEFAULT_THEME_REGISTRY}.`,
      default: DEFAULT_THEME_REGISTRY,
      helpValue: '<url>',
    }),
    select: Flags.boolean({
      description: 'Set the theme in blog.json. --no-select only copies the files.',
      allowNo: true,
      default: true,
    }),
    overwrite: Flags.boolean({ description: 'Replace theme files that differ from the registry without asking.' }),
    'dry-run': Flags.boolean({ description: 'Show what would change without writing anything.' }),
    json: Flags.boolean({ description: 'Print the result as JSON.' }),
  };

  public async run(): Promise<void> {
    const { args, flags } = await this.parse(ThemesAdd);
    const dryRun = flags['dry-run'] ?? false;
    const source = await resolveSiteSource(flags.source);
    const { url, item } = await fetchThemeItem(args.theme, flags.registry);
    const plan = await planThemeInstall(source, item, flags.select);

    const changed = plan.files.filter((file) => file.status === 'updated').map((file) => file.target);
    if (changed.length > 0 && !dryRun && !flags.overwrite) {
      const message = `${changed.join(', ')} ${changed.length === 1 ? 'differs' : 'differ'} from the registry version.`;
      if (flags.json || !process.stdin.isTTY || !process.stdout.isTTY) {
        throw new Errors.CLIError(`${message} Pass --overwrite to replace ${changed.length === 1 ? 'it' : 'them'}.`, { exit: ExitCode.Usage });
      }
      if (!await confirmAction(`${message} Replace ${changed.length === 1 ? 'it' : 'them'}?`)) {
        this.log('Cancelled. Nothing was written.');
        return;
      }
    }
    if (!dryRun) await writeThemeInstall(source, plan);

    if (flags.json) {
      this.log(renderJson({
        name: item.name,
        title: item.title ?? null,
        version: item.version ?? null,
        url: url.href,
        theme: `./${plan.directory}`,
        files: plan.files.map((file) => ({ path: file.target, status: file.status })),
        extraFiles: plan.extraFiles,
        blogJson: plan.blogJson.status,
        dryRun,
      }));
      return;
    }
    this.render(plan, dryRun, flags.source);
  }

  private render(plan: ThemeInstallPlan, dryRun: boolean, source: string): void {
    const { item, directory } = plan;
    const label = sanitizeTerminalText([item.title ?? item.name, item.version].filter(Boolean).join(' '));
    this.log(dryRun
      ? `Dry run: would add ${label} to ${directory}. Nothing was written.`
      : `${chalk.green('✓ ')}Added ${label} to ${directory}`);
    for (const file of plan.files) this.log(`  ${file.status.padEnd(10)} ${file.target}`);
    if (plan.extraFiles.length > 0) {
      this.log(chalk.dim(`  Kept files the theme does not ship: ${sanitizeTerminalText(plan.extraFiles.join(', '))}`));
    }

    const setting = `"theme": "./${directory}"`;
    const blogJson = {
      created: `Created blog.json with ${setting}`,
      updated: `Set ${setting} in blog.json`,
      unchanged: `blog.json already has ${setting}`,
      skipped: undefined,
    }[plan.blogJson.status];
    if (blogJson) this.log(dryRun ? `Would: ${blogJson}` : `${chalk.green('✓ ')}${blogJson}`);
    if (dryRun) return;

    const dev = source === '.' ? `${CLI} dev` : `${CLI} dev --source ${/^[\w./-]+$/.test(source) ? source : JSON.stringify(source)}`;
    this.log(plan.blogJson.status === 'skipped'
      ? `\nNext: set ${setting} in blog.json, then run \`${dev}\` to preview it.`
      : `\nNext: run \`${dev}\` to preview it.`);
  }
}