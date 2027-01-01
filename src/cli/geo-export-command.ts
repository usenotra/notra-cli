import { createWriteStream, rmSync } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Writable } from 'node:stream';
import { Args, Flags } from '@oclif/core';
import { NotraCommand } from '../base-command';
import {
  GEO_EXPORT_FORMATS,
  GEO_EXPORT_OPERATIONS,
  GEO_EXPORT_PAGE_SIZE,
  GEO_EXPORT_RATE_LIMIT_RETRIES,
} from '../constants/geo';
import { ApiError } from '../lib/http-client';
import type { PreparedOperation } from '../types/api-command';
import type { GeoExportDataset } from '../types/geo';
import { getOperation, prepareOperation } from '../utils/api-command';
import { geoExportRetryDelayMs, readGeoExportPage } from '../utils/geo-export';
import { CLI } from '../utils/cli-command';

export function createGeoExportCommand(dataset: GeoExportDataset): typeof NotraCommand {
  const spec = getOperation(GEO_EXPORT_OPERATIONS[dataset]);
  const rows = dataset === 'checks' ? 'one row per stored answer' : 'one row per cited URL in each answer';

  return class GeoExportCommand extends NotraCommand {
    static override description = `Export GEO ${dataset}, ${rows}, following the cursor until every page is written. Columns are listed in the GEO data export guide.`;

    static override examples = [
      `<%= config.bin %> geo export ${dataset} project_1 --since 2026-12-01 --output ${dataset}.csv`,
      `<%= config.bin %> geo export ${dataset} project_1 --format ndjson --engine chatgpt,perplexity`,
      `<%= config.bin %> geo export ${dataset} project_1 --updated-since 2026-12-19T00:00:00Z --format json`,
    ];

    static override args = {
      projectId: Args.string({ required: true, description: 'GEO project ID.' }),
    };

    static override flags = {
      since: Flags.string({ description: 'Only answers captured at or after this date (YYYY-MM-DD, 00:00 UTC) or ISO time.' }),
      until: Flags.string({ description: 'Only answers captured before this time. A bare date includes that whole UTC day.' }),
      'updated-since': Flags.string({
        description: 'Only answers inserted or changed at or after this ISO time, ordered by updatedAt. Pass the largest updatedAt you exported for an incremental sync.',
      }),
      engine: Flags.string({ description: `Engine ID from \`${CLI} geo engines\`. Repeat or separate with commas.`, multiple: true, delimiter: ',' }),
      prompt: Flags.string({ description: 'Prompt ID. Repeat or separate with commas.', multiple: true, delimiter: ',' }),
      format: Flags.string({ description: 'csv (default), ndjson, or json for one array of rows.', options: GEO_EXPORT_FORMATS, default: 'csv' }),
      limit: Flags.integer({ min: 1, description: 'Stop after this many rows and print the cursor to resume from on stderr.' }),
      cursor: Flags.string({ description: 'Resume from a cursor an earlier export printed. Keep the other filters unchanged.' }),
      output: Flags.string({ char: 'o', description: 'Write to this file instead of stdout. It only appears once the export finished.' }),
      timeout: Flags.integer({ min: 1, default: 60, description: 'Timeout per page request in seconds.' }),
    };

    public async run(): Promise<void> {
      const { args, flags } = await this.parse(GeoExportCommand);
      const format = flags.format;
      const filters = {
        since: flags.since,
        until: flags.until,
        'updated-since': flags['updated-since'],
        engine: flags.engine?.length ? flags.engine.join(',') : undefined,
        'prompt-id': flags.prompt?.length ? flags.prompt.join(',') : undefined,
        format,
      };
      const temporary = flags.output ? `${flags.output}.${process.pid}.partial` : undefined;
      const out: Writable = temporary ? createWriteStream(temporary, { flags: 'wx' }) : process.stdout;
      const write = async (text: string) => {
        if (text && !out.write(text)) await once(out, 'drain');
      };

      const onInterrupt = () => {
        if (temporary) rmSync(temporary, { force: true });
        process.exit(130);
      };
      process.once('SIGINT', onInterrupt);

      let cursor = flags.cursor;
      let total = 0;
      let pages = 0;
      try {
        while (true) {
          const remaining = flags.limit === undefined ? GEO_EXPORT_PAGE_SIZE : flags.limit - total;
          const prepared = prepareOperation(spec, args, { ...filters, cursor, limit: Math.min(GEO_EXPORT_PAGE_SIZE, remaining) });
          const { text, headers } = await this.fetchPage(prepared.path, prepared.query, flags.timeout);
          const page = readGeoExportPage(dataset, format, text, headers, { first: pages === 0 });
          if (format === 'json') await write(pages === 0 ? '[\n' : page.rows > 0 && total > 0 ? ',\n' : '');
          await write(page.chunk);
          pages += 1;
          total += page.rows;
          cursor = page.nextCursor ?? undefined;
          if (!cursor) break;
          if (flags.limit !== undefined && total >= flags.limit) {
            this.logToStderr(JSON.stringify({ stoppedAt: total, nextCursor: cursor }));
            break;
          }
        }
        if (format === 'json') await write(total > 0 ? '\n]\n' : ']\n');
        if (temporary && flags.output) {
          out.end();
          await once(out, 'finish');
          await rename(temporary, flags.output);
          this.logToStderr(`Exported ${total} ${dataset} rows (${pages} ${pages === 1 ? 'page' : 'pages'}) to ${flags.output}.`);
        }
      } catch (error) {
        if (temporary) {
          out.destroy();
          await rm(temporary, { force: true });
        }
        throw error;
      } finally {
        process.removeListener('SIGINT', onInterrupt);
      }
    }

    // A long export can outlive an OAuth access token and hit the per-minute
    // export limit, so refresh before each page and wait out a 429.
    private async fetchPage(path: string, query: PreparedOperation['query'], timeoutSeconds: number) {
      for (let attempt = 0; ; attempt += 1) {
        try {
          const client = await this.refreshedApi();
          return await client.requestText('GET', path, { query, timeoutMs: timeoutSeconds * 1000 });
        } catch (error) {
          if (!(error instanceof ApiError) || error.statusCode !== 429 || attempt >= GEO_EXPORT_RATE_LIMIT_RETRIES) throw error;
          await sleep(geoExportRetryDelayMs(error.retryAfter));
        }
      }
    }
  };
}
