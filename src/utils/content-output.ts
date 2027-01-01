import chalk from 'chalk';
import type {
  BrandIdentity,
  CascadingDeletion,
  GenerationJob,
  GenerationJobEvent,
  IntegrationsResponse,
  Post,
  Schedule,
} from '../types/content';
import type { WatchStatus } from '../types/api-command';
import { formatBool, formatDate, renderKv, renderTable, sanitizeTerminalText, shouldUseColor, truncate } from './output';
import { CLI } from './cli-command';

export const success = (message: string) => `${shouldUseColor() ? chalk.green('✓ ') : '✓ '}${message}`;

export function renderPosts(result: unknown): string {
  const { posts, pagination } = result as {
    posts: Post[];
    pagination: { currentPage: number; totalPages: number; totalItems: number };
  };
  const table = renderTable(posts, {
    columns: [
      { header: 'ID', get: (post) => post.id },
      { header: 'Title', get: (post) => truncate(post.title, 40) },
      { header: 'Type', get: (post) => post.contentType },
      { header: 'Status', get: (post) => post.status },
      { header: 'Updated', get: (post) => formatDate(post.updatedAt) },
    ],
  });
  return `${table}\n\nPage ${pagination.currentPage} of ${pagination.totalPages} (${pagination.totalItems} total)`;
}

export function renderPost(result: unknown): string {
  const { post } = result as { post: Post };
  return renderKv([
    ['ID', post.id],
    ['Title', post.title],
    ['Slug', post.slug ?? '—'],
    ['Type', post.contentType],
    ['Status', post.status],
    ['Created', formatDate(post.createdAt)],
    ['Updated', formatDate(post.updatedAt)],
  ]);
}

export function renderBrands(result: unknown): string {
  return renderTable((result as { brandIdentities: BrandIdentity[] }).brandIdentities, {
    columns: [
      { header: 'ID', get: (brand) => brand.id },
      { header: 'Name', get: (brand) => truncate(brand.name, 30) },
      { header: 'Default', get: (brand) => formatBool(brand.isDefault) },
      { header: 'Website', get: (brand) => truncate(brand.websiteUrl, 32) },
      { header: 'Updated', get: (brand) => formatDate(brand.updatedAt) },
    ],
  });
}

export function renderBrand(result: unknown): string {
  const { brandIdentity: brand } = result as { brandIdentity: BrandIdentity };
  return renderKv([
    ['ID', brand.id],
    ['Name', brand.name],
    ['Default', formatBool(brand.isDefault)],
    ['Website', brand.websiteUrl],
    ['Company', brand.companyName ?? '—'],
    ['Tone', brand.toneProfile ?? brand.customTone ?? '—'],
    ['Audience', brand.audience ?? '—'],
    ['Language', brand.language ?? '—'],
    ['Updated', formatDate(brand.updatedAt)],
  ]);
}

export function renderIntegrations(result: unknown): string {
  const { github, linear, slack } = result as IntegrationsResponse;
  const rows = [
    ...github.map((item) => ({
      id: item.id, type: 'github', display: item.displayName,
      detail: item.owner && item.repo ? `${item.owner}/${item.repo}` : '—',
    })),
    ...linear.map((item) => ({
      id: item.id, type: 'linear', display: item.displayName,
      detail: item.linearTeamName ?? item.linearOrganizationName ?? '—',
    })),
    ...slack.map((item) => {
      const { id, displayName } = (item ?? {}) as { id?: unknown; displayName?: unknown };
      return { id: id === undefined ? '—' : String(id), type: 'slack', display: displayName === undefined ? '—' : String(displayName), detail: '—' };
    }),
  ];
  return renderTable(rows, {
    columns: [
      { header: 'ID', get: (row) => row.id },
      { header: 'Type', get: (row) => row.type },
      { header: 'Name', get: (row) => row.display },
      { header: 'Detail', get: (row) => row.detail },
    ],
    empty: 'No integrations connected.',
  });
}

export function renderSchedules(result: unknown): string {
  return renderTable((result as { schedules: Schedule[] }).schedules, {
    columns: [
      { header: 'ID', get: (schedule) => schedule.id },
      { header: 'Name', get: (schedule) => truncate(schedule.name, 30) },
      { header: 'Output', get: (schedule) => schedule.outputType },
      { header: 'Cron', get: (schedule) => formatCron(schedule.sourceConfig.cron) },
      { header: 'Enabled', get: (schedule) => formatBool(schedule.enabled) },
      { header: 'Auto-publish', get: (schedule) => formatBool(schedule.autoPublish) },
      { header: 'Updated', get: (schedule) => formatDate(schedule.updatedAt) },
    ],
    empty: 'No schedules.',
  });
}

function formatCron(cron: Schedule['sourceConfig']['cron']): string {
  const time = `${String(cron.hour).padStart(2, '0')}:${String(cron.minute).padStart(2, '0')}`;
  if (cron.frequency === 'weekly') return `weekly day ${cron.dayOfWeek ?? '?'} @ ${time}`;
  if (cron.frequency === 'monthly') return `monthly day ${cron.dayOfMonth ?? '?'} @ ${time}`;
  return `${cron.frequency} @ ${time}`;
}

export function renderDeletion(noun: string, verb = 'Deleted') {
  return (result: unknown): string => {
    const { id, disabledSchedules = [], disabledEvents = [] } = result as CascadingDeletion;
    return [
      success(`${verb} ${noun} ${id}.`),
      ...(disabledSchedules.length ? [`Disabled ${disabledSchedules.length} schedule(s) that referenced it.`] : []),
      ...(disabledEvents.length ? [`Disabled ${disabledEvents.length} event trigger(s).`] : []),
    ].join('\n');
  };
}

// A generation job, as queued or as read back from its status endpoint.
export function generationJob(result: unknown): GenerationJob {
  return (result as { job: GenerationJob }).job;
}

export function generationStatus(result: unknown): WatchStatus {
  const { status } = generationJob(result);
  if (status === 'skipped') return 'failed';
  return status === 'completed' || status === 'failed' ? status : 'running';
}

export function generationFailure(result: unknown): string {
  const { status, error } = generationJob(result);
  if (status === 'skipped') return error || 'Generation skipped. Check the selected sources and lookback window.';
  return error ?? 'Generation failed.';
}

export function renderPostGenerationStatus(result: unknown): string {
  const { job, events = [] } = result as { job: GenerationJob; events?: GenerationJobEvent[] };
  const lines = [renderKv([
    ['Job', job.id],
    ['Status', job.status],
    ['Type', job.contentType ?? '—'],
    ['Lookback', job.lookbackWindow ?? '—'],
    ['Post ID', job.postId ?? '—'],
    ['Created', formatDate(job.createdAt)],
    ['Updated', formatDate(job.updatedAt)],
    ['Completed', formatDate(job.completedAt)],
    ['Error', job.error ?? '—'],
  ])];
  if (events.length > 0) {
    lines.push('', 'Recent events:');
    for (const event of events.slice(-5)) {
      const fields = [formatDate(event.createdAt), event.type, event.message].map((field) =>
        sanitizeTerminalText(field).replace(/\s+/g, ' ').trim(),
      );
      lines.push(`  ${fields.join('  ')}`);
    }
  }
  return lines.join('\n');
}

export function renderBrandGenerationStatus(result: unknown): string {
  const { job } = result as { job: GenerationJob };
  return renderKv([
    ['Job', job.id],
    ['Status', job.status],
    ['Step', job.step ?? '—'],
    ['Progress', `${job.currentStep}/${job.totalSteps}`],
    ['Brand ID', job.brandIdentityId ?? '—'],
    ['Created', formatDate(job.createdAt)],
    ['Updated', formatDate(job.updatedAt)],
    ['Completed', formatDate(job.completedAt)],
    ['Error', job.error ?? '—'],
  ]);
}

export function renderPostGenerate(result: unknown, flags: Record<string, unknown>): string | undefined {
  const job = generationJob(result);
  if (!flags.wait) {
    return `${success(`Queued generation job ${job.id}.`)}\nTrack progress: ${CLI} posts status ${job.id}`;
  }
  if (generationStatus(result) === 'failed') return undefined;
  if (job.status === 'completed' && job.postId) return success(`Created post ${job.postId}.`);
  return `Final status: ${job.status}`;
}

export function renderBrandGenerate(result: unknown, flags: Record<string, unknown>): string | undefined {
  const job = generationJob(result);
  if (!flags.wait) {
    return `${success(`Queued brand-identity job ${job.id}.`)}\nTrack progress: ${CLI} brands status ${job.id}`;
  }
  if (job.status === 'failed') return undefined;
  if (job.status === 'completed') return success(`Created brand identity ${job.brandIdentityId}.`);
  return `Final status: ${job.status}`;
}

// Without --wait the queued job prints as { jobId, job }.
export function queuedJob(result: unknown): unknown {
  return { jobId: generationJob(result).id, job: generationJob(result) };
}

// An empty string clears these fields, as `null` does.
export function clearEmpty(body: Record<string, unknown>, fields: readonly string[]): void {
  for (const field of fields) if (body[field] === '') body[field] = null;
}
