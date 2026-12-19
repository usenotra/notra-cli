import chalk from 'chalk';
import type {
  BrandIdentity,
  CascadingDeletion,
  GenerationJob,
  IntegrationsResponse,
  Post,
  Schedule,
} from '../types/content';
import type { WatchStatus } from '../types/api-command';
import { formatBool, formatDate, renderKv, renderTable, shouldUseColor, truncate } from './output';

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

export function renderDeletion(noun: string) {
  return (result: unknown): string => {
    const { id, disabledSchedules = [], disabledEvents = [] } = result as CascadingDeletion;
    return [
      success(`Deleted ${noun} ${id}.`),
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
  return status === 'completed' || status === 'failed' ? status : 'running';
}

export function describeGeneration(result: unknown): string {
  const job = generationJob(result);
  const created = job.postId ? `, post ${job.postId}` : job.brandIdentityId ? `, brand identity ${job.brandIdentityId}` : '';
  return `Job ${job.id}: ${job.status}${created}${job.error ? ` (${job.error})` : ''}`;
}

// Without --wait the queued job prints as { jobId, job }.
export function queuedJob(result: unknown): unknown {
  return { jobId: generationJob(result).id, job: generationJob(result) };
}

// An empty string clears these fields, as `null` does.
export function clearEmpty(body: Record<string, unknown>, fields: readonly string[]): void {
  for (const field of fields) if (body[field] === '') body[field] = null;
}
