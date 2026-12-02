import { Args, Flags } from '@oclif/core';
import { NotraCommand } from '../../../base-command';
import { ExitCode } from '../../../constants/exit';
import { loadTrafficSnapshot, trafficSources } from '../../../utils/traffic-watch-data';
import { watchTraffic } from '../../../utils/traffic-watch-session';

export default class GeoTrafficWatch extends NotraCommand {
  static override description = 'Watch daily Web, AI traffic, or MCP analytics in a live terminal chart.';
  static override examples = [
    'notra geo traffic watch <projectId>',
    'notra geo traffic watch <projectId> --source ai --chart bars',
  ];

  static override args = {
    projectId: Args.string({ description: 'GEO project ID.', required: true }),
  };

  static override flags = {
    source: Flags.string({ options: trafficSources, default: 'web', description: 'Initial analytics source: web (default), ai, or mcp.' }),
    chart: Flags.string({ options: ['signal', 'bars'], default: 'signal', description: 'Signal (default Braille line) or bars (daily columns).' }),
    days: Flags.string({ options: ['7', '14'], default: '14', description: 'Rolling window in UTC days: 7 or 14 (default).' }),
    'poll-interval': Flags.integer({ min: 5, max: 3600, default: 30, description: 'Seconds between refreshes (default: 30).' }),
  };

  protected override requiresFreshAccessToken = false;

  public async run(): Promise<void> {
    const { args: { projectId }, flags } = await this.parse(GeoTrafficWatch);
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(projectId)) {
      this.error('Invalid GEO project ID: use 1–100 letters, digits, underscores, or hyphens.', { exit: ExitCode.Usage });
    }
    if (this.emitJson() || (flags as { json?: boolean }).json || !process.stdin.isTTY || process.env.TERM === 'dumb') {
      this.error('Traffic watch requires an interactive terminal. Use a one-shot command such as `notra geo traffic web <projectId> --json` for JSON.', {
        exit: ExitCode.Usage,
      });
    }
    await watchTraffic({
      projectId,
      source: flags.source,
      days: flags.days === '7' ? 7 : 14,
      chart: flags.chart,
      intervalMs: flags['poll-interval'] * 1000,
      load: async (source, days, signal) => {
        const client = await this.freshAuthenticatedApi();
        signal.throwIfAborted();
        return loadTrafficSnapshot(client, projectId, source, days, signal);
      },
    });
  }
}
