import { select } from '@inquirer/prompts';
import chalk from 'chalk';
import { Args, Errors, Flags } from '../../cli/core';
import { LocalCommand } from '../../cli/local-command';
import { ExitCode } from '../../constants/exit';
import { DEFAULT_THEME_REGISTRY } from '../../constants/themes';
import type { ThemeInstallPlan } from '../../types/themes';
import { lineDiff } from '../../utils/line-diff';
import { renderJson, sanitizeTerminalText } from '../../utils/output';
import { resolveSiteSource } from '../../utils/site-source';
import { fetchThemeIndex, fetchThemeItem, planThemeInstall, writeThemeInstall } from '../../utils/themes';
import { CLI } from '../../utils/cli-command';

export default class ThemesAdd extends LocalCommand {
  static override description = 'Add a theme from a themes registry to a local Notra Sites folder and select it in blog.json. No login required.';
  static override examples = [
    '<%= config.bin %> <%= command.id %>',
    '<%= config.bin %> <%= command.id %> plain',
    '<%= config.bin %> <%= command.id %> https://themes.example.com/r/acme.json',
    '<%= config.bin %> <%= command.id %> plain --source ./hosted-site --no-select',
    '<%= config.bin %> <%= command.id %> plain --diff',
  ];

  static override args = {
    theme: Args.string({ description: 'Theme name, or an https:// URL to a theme JSON file. Leave it out to pick from a list.', required: false }),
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
    overwrite: Flags.boolean({ char: 'o', description: 'Replace theme files that differ from the registry without asking.' }),
    'dry-run': Flags.boolean({ description: 'Show what would change without writing anything.' }),
    diff: Flags.boolean({ description: 'Show how your theme files differ from the registry without writing anything.' }),
    json: Flags.boolean({ description: 'Print the result as JSON.' }),
  };

  public async run(): Promise<void> {
    const { args, flags } = await this.parse(ThemesAdd);
    const dryRun = Boolean(flags['dry-run'] || flags.diff);
    const interactive = !flags.json && Boolean(process.stdin.isTTY && process.stdout.isTTY);
    const source = await resolveSiteSource(flags.source);
    const { url, item } = await fetchThemeItem(args.theme ?? await this.pickTheme(flags.registry, interactive), flags.registry);
    const plan = await planThemeInstall(source, item, flags.select);

    const changed = plan.files.filter((file) => file.status === 'updated');
    if (changed.length > 0 && !dryRun && !flags.overwrite) {
      const them = changed.length === 1 ? 'it' : 'them';
      const message = `${changed.map((file) => file.target).join(', ')} ${changed.length === 1 ? 'differs' : 'differ'} from ${themeLabel(plan)}`;
      if (!interactive) {
        throw new Errors.CLIError(`${message}. Pass --diff to see how, or --overwrite to replace ${them}.`, { exit: ExitCode.Usage });
      }
      if (!await this.confirmReplace(plan, `${message}. Replace ${them}?`)) {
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
    if (flags.diff) this.renderDiff(plan);
    else this.render(plan, dryRun, flags.source);
  }

  private async pickTheme(registry: string, interactive: boolean): Promise<string> {
    if (!interactive) {
      throw new Errors.CLIError(`Name a theme, like \`${CLI} themes add plain\`. Run \`${CLI} themes list\` to see them all.`, { exit: ExitCode.Usage });
    }
    const { items } = await fetchThemeIndex(registry);
    if (items.length === 0) throw new Errors.CLIError('This registry has no themes.', { exit: ExitCode.NotFound });
    return select({
      message: 'Which theme do you want to add?',
      pageSize: 12,
      choices: items.map((item) => ({
        name: sanitizeTerminalText(item.title),
        value: item.name,
        description: item.audience && sanitizeTerminalText(item.audience),
      })),
    });
  }

  /** Asks before replacing files the site's owner may have edited, and shows what would be lost. */
  private async confirmReplace(plan: ThemeInstallPlan, message: string): Promise<boolean> {
    while (true) {
      const answer = await select({
        message,
        choices: [
          { name: 'Show the changes', value: 'diff' },
          { name: 'Replace', value: 'replace' },
          { name: 'Keep mine', value: 'keep' },
        ],
      });
      if (answer !== 'diff') return answer === 'replace';
      this.renderDiff(plan);
    }
  }

  private renderDiff(plan: ThemeInstallPlan): void {
    const changed = plan.files.filter((file) => file.status !== 'unchanged');
    if (changed.length === 0) {
      this.log(`${plan.directory} is the same as ${themeLabel(plan)}.`);
      return;
    }
    for (const file of changed) {
      if (file.before === undefined) {
        this.log(`${chalk.bold(file.target)} is new, ${file.content.trimEnd().split('\n').length} lines\n`);
        continue;
      }
      this.log(`${chalk.bold(file.target)} ${chalk.dim('- yours  + registry')}`);
      for (const line of lineDiff(file.before, file.content)) {
        const text = sanitizeTerminalText(line);
        this.log(line.startsWith('+') ? chalk.green(text) : line.startsWith('-') ? chalk.red(text) : chalk.dim(text));
      }
      this.log('');
    }
  }

  private render(plan: ThemeInstallPlan, dryRun: boolean, source: string): void {
    const { item, directory } = plan;
    const label = themeLabel(plan);
    const isNew = plan.files.every((file) => file.status === 'created');
    const isSame = plan.files.every((file) => file.status === 'unchanged');
    const from = plan.currentVersion && plan.currentVersion !== item.version ? ` from ${sanitizeTerminalText(plan.currentVersion)}` : '';
    if (dryRun) this.log(`Dry run: would ${isNew ? 'add' : 'update'} ${label} in ${directory}. Nothing was written.`);
    else if (isSame) this.log(`${chalk.green('✓ ')}${label} is already up to date in ${directory}`);
    else this.log(`${chalk.green('✓ ')}${isNew ? `Added ${label} to ${directory}` : `Updated ${directory}${from} to ${label}`}`);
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

    if (isNew) this.log('\nThe files are yours to edit: colors and fonts in theme.json, everything else in theme.css.');
    const dev = source === '.' ? `${CLI} dev` : `${CLI} dev --source ${/^[\w./-]+$/.test(source) ? source : JSON.stringify(source)}`;
    this.log(plan.blogJson.status === 'skipped'
      ? `\nNext: set ${setting} in blog.json, then run \`${dev}\` to preview it.`
      : `\nNext: run \`${dev}\` to preview it.`);
  }
}

function themeLabel({ item }: ThemeInstallPlan): string {
  return sanitizeTerminalText([item.title ?? item.name, item.version].filter(Boolean).join(' '));
}
