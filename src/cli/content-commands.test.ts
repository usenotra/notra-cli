import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readCliProcess } from '../utils/cli-test';

describe('content commands through the generic API path', () => {
  let directory: string;
  let server: ReturnType<typeof Bun.serve>;
  let last: { method: string; path: string; query: Record<string, string>; body: unknown } | undefined;
  const root = join(import.meta.dir, '../..');
  const organization = { id: 'org_1', slug: 'acme', name: 'Acme', logo: null };
  const job = { id: 'job_1', status: 'queued', postId: null, error: null };
  let outcome: { status: string; postId: string | null; error: string | null } = { status: 'completed', postId: 'post_9', error: null };

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'notra-cli-content-test-'));
    server = Bun.serve({
      hostname: '127.0.0.1', port: 0,
      async fetch(request) {
        const url = new URL(request.url);
        const body = request.method === 'GET' || request.method === 'DELETE' ? null : await request.json().catch(() => null);
        last = { method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams), body };
        if (url.pathname === '/v1/posts/missing') return Response.json({ organization, post: null });
        if (url.pathname === '/v1/brand-identities/missing') return Response.json({ organization, brandIdentity: null });
        if (url.pathname === '/v1/posts/generate') return Response.json({ organization, job });
        if (url.pathname === '/v1/posts/generate/job_1') return Response.json({ job: { ...job, ...outcome }, events: [] });
        return Response.json({ organization, schedule: { id: 'schedule_1', name: 'Daily' } });
      },
    });
  });

  afterAll(async () => {
    server?.stop(true);
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  function run(args: string[], input?: string) {
    last = undefined;
    const child = Bun.spawn(['bun', 'src/run.ts', ...args, '--base-url', server.url.href, '--json'], {
      cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
      env: { ...process.env, HOME: directory, XDG_CONFIG_HOME: directory, NOTRA_API_KEY: 'test_key', NOTRA_BASE_URL: undefined, NOTRA_ORGANIZATION_ID: undefined },
    });
    if (input !== undefined) child.stdin.write(input);
    child.stdin.end();
    return readCliProcess(child);
  }

  test('a missing post or brand identity still exits 5', async () => {
    for (const [args, error] of [
      [['posts', 'get', 'missing'], 'Post missing not found.'],
      [['brands', 'get', 'missing'], 'Brand identity missing not found.'],
    ] as const) {
      const result = await run([...args]);
      expect(result.code, result.stdout + result.stderr).toBe(5);
      expect(JSON.parse(result.stdout)).toEqual({ error });
    }
  });

  test('renamed flags keep working and warn with the new name', async () => {
    for (const [args, warning, expected] of [
      [['posts', 'list', '--brand', 'brand_1'], '--brand is deprecated. Use --brand-identity-id.', { path: '/v1/posts', query: { brandIdentityId: 'brand_1' } }],
      [['schedules', 'list', '--repo', 'repo_1,repo_2'], '--repo is deprecated. Use --repository-ids.', { path: '/v1/schedules', query: { repositoryIds: 'repo_1,repo_2' } }],
      [['brands', 'update', 'brand_1', '--tone', 'Formal', '--default'], '--tone is deprecated. Use --tone-profile.', { body: { toneProfile: 'Formal', isDefault: true } }],
      [['geo', 'sequences', 'create', 'project_1', '--name', 'Flow', '--step', 'First turn here', '--step', 'Second turn here'], '--step is deprecated. Use --steps.', { body: { name: 'Flow', steps: ['First turn here', 'Second turn here'] } }],
      [['geo', 'competitors', 'upsert', 'project_1', '--name', 'Initech', '--synonym', 'Initrode'], '--synonym is deprecated. Use --synonyms.', { body: { name: 'Initech', synonyms: ['Initrode'], domain: null } }],
      [['geo', 'briefs', 'create', 'project_1', '--topic', 'Pricing', '--brand-voice', 'brand_1', '--competitor', 'comp_1', '--yes'], '--brand-voice is deprecated. Use --brand-voice-ids.', { body: { topic: 'Pricing', brandVoiceIds: ['brand_1'], competitorIds: ['comp_1'] } }],
      [['schedules', 'update', 'schedule_1', '--config-file', '-'], '--config-file is deprecated. Use --body-file.', { method: 'PATCH', body: { enabled: false } }],
    ] as const) {
      const result = await run([...args], '{"enabled":false}');
      expect(result.code, result.stdout + result.stderr).toBe(0);
      expect(result.stderr).toContain(`Warning: ${warning}`);
      expect(last).toMatchObject(expected);
    }
  });

  test('schedules create keeps its cron flags and ignores the deprecated publish destination', async () => {
    const result = await run([
      'schedules', 'create', '--name', 'Daily', '--frequency', 'daily', '--hour', '9', '--minute', '0',
      '--output-type', 'changelog', '--repository', 'repo_1', '--publish-destination', 'webflow', '--brand-voice', 'brand_1',
    ]);
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(last?.body).toEqual({
      name: 'Daily', sourceType: 'cron', sourceConfig: { cron: { frequency: 'daily', hour: 9, minute: 0 } },
      targets: { repositoryIds: ['repo_1'] }, outputType: 'changelog', enabled: true, outputConfig: { brandVoiceId: 'brand_1' },
    });
    const help = await run(['schedules', 'create', '--help']);
    expect(help.stdout).not.toContain('publish-destination');
  });

  test('post commands send the project in the query for reads and body for writes', async () => {
    for (const [args, expected] of [
      [['posts', 'list'], { path: '/v1/posts', query: { projectId: 'project_1' } }],
      [['posts', 'create', '--title', 'News', '--content-type', 'blog_post', '--markdown', 'Hello'], { path: '/v1/posts', body: { projectId: 'project_1' } }],
      [['posts', 'generate', '--content-type', 'changelog', '--brief', 'Explain the release'], { path: '/v1/posts/generate', body: { projectId: 'project_1', brief: 'Explain the release' } }],
      [['api', 'call', 'listPostSummaries', '--param', 'projectId=project_1'], { path: '/v1/post-summaries', query: { projectId: 'project_1' } }],
      [['api', 'call', 'listPostCollections', '--param', 'projectId=project_1'], { path: '/v1/post-collections', query: { projectId: 'project_1' } }],
    ] as const) {
      const result = await run(args[0] === 'posts' ? [...args, '--project-id', 'project_1'] : [...args]);
      expect(result.code, result.stdout + result.stderr).toBe(0);
      expect(last).toMatchObject(expected);
    }
  });

  test('posts generate prints the queued job, or follows it with --wait', async () => {
    const queued = await run(['posts', 'generate', '--content-type', 'changelog', '--brand', 'brand_1', '--lookback', 'last_14_days']);
    expect(queued.code, queued.stdout + queued.stderr).toBe(0);
    expect(JSON.parse(queued.stdout)).toEqual({ jobId: 'job_1', job });
    expect(last?.body).toMatchObject({ contentType: 'changelog', brandIdentityId: 'brand_1', lookbackWindow: 'last_14_days' });
    expect(last?.body).not.toHaveProperty('dataPoints');

    const waited = await run(['posts', 'generate', '--content-type', 'changelog', '--wait', '--poll-interval', '1']);
    expect(waited.code, waited.stdout + waited.stderr).toBe(0);
    expect(JSON.parse(waited.stdout).job).toMatchObject({ status: 'completed', postId: 'post_9' });
  });

  test('help points to the writer and explains its source requirement', async () => {
    const rootHelp = (await run(['--help'])).stdout;
    expect(rootHelp).toContain('posts generate --content-type blog_post');
    expect(rootHelp).toContain('Write from GitHub:');
    expect(rootHelp).toContain(`--linear-integration LINEAR_ID --data-points '{"includeLinearData":true}'`);
    const help = await run(['posts', 'generate', '--help']);
    expect(help.stdout).toContain('cannot replace a source');
    expect(help.stdout).toContain('--project-id PROJECT_ID --wait');
    const linear = await run(['posts', 'generate', '--content-type', 'blog_post', '--linear-integration', 'linear_1', '--data-points', '{"includeLinearData":true}']);
    expect(linear.code, linear.stdout + linear.stderr).toBe(0);
    expect(last?.body).toMatchObject({ integrations: { linear: ['linear_1'] }, dataPoints: { includeLinearData: true } });
  });

  test('wait and watch stop on skipped activity or exhausted credits and keep the reason', async () => {
    const original = outcome;
    try {
      for (const [status, error] of [['skipped', 'No activity in this period'], ['failed', 'Add AI credits']] as const) {
        outcome = { status, postId: null, error };
        for (const args of [['generate', '--content-type', 'image', '--wait'], ['status', 'job_1', '--watch']]) {
          const result = await run(['posts', ...args]);
          expect(result.code, result.stdout + result.stderr).toBe(1);
          expect(JSON.parse(result.stdout).job).toMatchObject(outcome);
        }
      }
    } finally { outcome = original; }
  });

  test('terminal generation renderers keep their detailed output and failure fallback', async () => {
    const {
      generationFailure, renderBrandGenerate, renderBrandGenerationStatus,
      renderDeletion, renderPostGenerate, renderPostGenerationStatus,
    } = await import('../utils/content-output');
    const job = {
      id: 'job_1', status: 'running', contentType: 'changelog', lookbackWindow: 'last_7_days',
      postId: null, error: null, createdAt: '2026-10-08T08:00:00Z',
      updatedAt: '2026-10-08T08:00:00Z', completedAt: null,
    };
    const post = renderPostGenerationStatus({
      job,
      events: [{ type: 'started', message: 'Started', createdAt: '2026-10-08T08:01:00Z' }],
    });
    expect(post).toContain('Type:');
    expect(post).toContain('Recent events:');
    const hostile = renderPostGenerationStatus({
      job,
      events: [{ type: 'step\u001b[31m', message: 'line one\nline two\u0007', createdAt: 'not a date' }],
    });
    expect(hostile).toContain('  not a date  step  line one line two');
    expect(hostile).not.toMatch(/[\u0000-\u0008\u000b-\u001f]/);
    expect(post).toContain('2026-10-08 08:01:00  started  Started');

    const brand = renderBrandGenerationStatus({
      job: { ...job, brandIdentityId: 'brand_1', step: 'Scraping', currentStep: 2, totalSteps: 5 },
    });
    expect(brand).toContain('Step:');
    expect(brand).toMatch(/Progress:\s+2\/5/);

    expect(renderPostGenerate({ job: { id: 'job_1', status: 'queued' } }, {})).toContain('Queued generation job job_1.');
    expect(renderPostGenerate({ job: { id: 'job_1', status: 'completed', postId: 'post_9' } }, { wait: true })).toContain('Created post post_9.');
    expect(renderBrandGenerate({ job: { id: 'job_1', status: 'completed', brandIdentityId: 'brand_1' } }, { wait: true })).toContain('Created brand identity brand_1.');
    expect(renderPostGenerate({ job: { id: 'job_1', status: 'failed' } }, { wait: true })).toBeUndefined();
    expect(generationFailure({ job: { status: 'failed', error: null } })).toBe('Generation failed.');
    expect(generationFailure({ job: { status: 'failed', error: 'Boom' } })).toBe('Boom');
    expect(renderDeletion('integration', 'Removed')({ id: 'integration_1' })).toContain('Removed integration integration_1.');
  });

});
