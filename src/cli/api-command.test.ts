import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { API_COMMAND_FIXTURES, POST_GENERATION_RESPONSE } from '../constants/api-command-fixtures';
import { readCliProcess } from '../utils/cli-test';
import { startInterruptedStreamServer } from '../utils/http-test';
import { MAX_NDJSON_EVENT_BYTES } from '../constants/http';
import type { PendingChatApproval } from '../types/chats';

describe('curated API commands end to end', () => {
  let directory: string;
  let server: ReturnType<typeof Bun.serve>;
  let requests = 0;
  let errorStatus = 0;
  let errorMessage = 'Mock API error';
  let lastBody: unknown;
  const workflow = {
    name: 'Monday report', description: 'Check visibility', schedule: { frequency: 'weekly', dayOfWeek: 1 },
    nodes: [
      { id: 'start', type: 'core.trigger', title: 'Start' },
      { id: 'compare', type: 'autopilot.compare-visibility', title: 'Compare', config: { days: 7 } },
      { id: 'report', type: 'autopilot.post-to-slack', title: 'Report', config: { message: '{{nodes.compare.output.summary}}' } },
    ],
    edges: [{ source: 'start', target: 'compare' }, { source: 'compare', target: 'report' }],
  };
  let lastAuthorization: string | null;
  let serveSnapshot = false;
  let chatError = false;
  let chatApproval = false;
  let streamHang = false;
  let streamPayload: string | undefined;
  const root = join(import.meta.dir, '../..');
  const publicWebKey = 'public-project-test-key';
  const webSnippet = `<script src="https://example.com/notra.js" data-key="${publicWebKey}"></script>`;

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'notra-cli-test-'));
    const build = await readCliProcess(Bun.spawn(['bun', 'run', 'build'], { cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' }));
    expect(build.code, build.stderr).toBe(0);
    server = Bun.serve({
      hostname: '127.0.0.1', port: 0,
      async fetch(request) {
        requests++;
        if (errorStatus) return Response.json({ error: errorMessage }, { status: errorStatus });
        const url = new URL(request.url);
        const body = request.method === 'GET' || request.method === 'DELETE' ? null : await request.json().catch(() => null);
        lastBody = body;
        lastAuthorization = request.headers.get('authorization');
        if (url.pathname === '/v1/autopilot/workflows/wf' && request.method === 'GET') {
          if (url.searchParams.get('projectId') !== 'project_1') return Response.json({}, { status: 404 });
          return Response.json({ workflowId: 'wf', definition: workflow, enabled: true, requiresDashboardApproval: false });
        }
        if (serveSnapshot) {
          if (url.pathname.endsWith('/visibility/overview')) return Response.json({
            organization: POST_GENERATION_RESPONSE.organization, configured: true, engines: [],
          });
          return Response.json({ error: 'Optional unavailable' }, { status: 503 });
        }
        if (url.pathname === '/v1/posts/generate') return Response.json(POST_GENERATION_RESPONSE);
        if (url.pathname === '/v1/posts/post_1' && request.method === 'PATCH') {
          return Response.json({ organization: POST_GENERATION_RESPONSE.organization, post: {
            id: 'post_1', title: 'Post', slug: null, content: '', htmlUrl: null, markdown: null, rawHtml: null,
            recommendations: null, contentType: 'blog_post', sourceMetadata: null, status: 'draft', createdAt: '', updatedAt: '',
          } });
        }
        if (url.pathname === '/v1/geo/ingest/setup') {
          const projectSelected = url.searchParams.get('projectId') === 'project_1';
          return Response.json({
            snippets: { Next: 'Read NOTRA_GEO_TOKEN from the environment.' },
            ...(projectSelected ? { webKey: publicWebKey, webSnippet } : {}),
          });
        }
        if (url.pathname.endsWith('/geo/visibility/competitor-share')) {
          const points = Array.from({ length: 50 }, (_, i) => ({ brand: `Brand ${i}`, mentions: i === 0 ? 3 : 2 }));
          return Response.json({
            configured: true, organization: POST_GENERATION_RESPONSE.organization,
            points,
            timeseries: [
              ...points.map(({ brand }) => ({ brand, day: '2026-12-01', mentions: 2 })),
              { brand: 'Brand 0', day: '2026-12-02', mentions: 1 },
              { brand: 'Acme', day: '2026-12-02', mentions: 1 },
            ],
          });
        }
        if (url.pathname.endsWith('/stream')) {
          if (streamPayload !== undefined) return new Response('{"type":"pending"}\n' + streamPayload);
          if (streamHang) return new Response(new ReadableStream({ start(controller) {
            controller.enqueue(new TextEncoder().encode('{"type":"pending"}\n'));
          } }));
          return new Response('{"type":"text.delta","text":"Hallo 🌍"}\n{"type":"done"}', { headers: {
            'content-type': 'application/x-ndjson',
            ...(url.searchParams.get('includeTailIndex') ? { 'x-eve-stream-tail-index': '41' } : {}),
          } });
        }
        if ((url.pathname === '/v1/chats' || url.pathname === '/v1/chats/chat_1') && request.method === 'POST') {
          if (chatError) return new Response('data: {"type":"error","errorText":"No credits"}\n\n');
          if (chatApproval) return new Response([
            { type: 'start', messageMetadata: { chatId: 'chat_1' } },
            { type: 'text-delta', delta: 'Please approve publishing.' },
            { type: 'tool-input-available', toolCallId: 'call_1', toolName: 'publishPost', input: { postId: 'post_1' } },
            { type: 'tool-approval-request', approvalId: 'approval_1', toolCallId: 'call_1' },
          ].map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join('') + 'data: [DONE]\n\n');
          return new Response('data: {"type":"start","messageMetadata":{"chatId":"chat_1"}}\n\ndata: {"type":"text-delta","delta":"Hallo "}\n\ndata: {"type":"text-delta","textDelta":"Welt"}\n\ndata: [DONE]\n\n', { headers: { 'content-type': 'text/event-stream' } });
        }
        return Response.json({ method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams), body, authorization: request.headers.get('authorization') });
      },
    });
  });

  afterAll(async () => {
    server?.stop(true);
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  function run(args: string[], built = false, input?: string, authenticated = true, baseUrl = server.url.href) {
    const child = Bun.spawn([built ? 'node' : 'bun', built ? 'dist/run.js' : 'src/run.ts', ...args, '--base-url', baseUrl, '--json'], {
      cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
      env: { ...process.env, HOME: directory, XDG_CONFIG_HOME: directory, NOTRA_API_KEY: authenticated ? 'test_key' : undefined, NOTRA_BASE_URL: undefined, NOTRA_ORGANIZATION_ID: undefined },
    });
    if (input !== undefined) child.stdin.write(input);
    child.stdin.end();
    return readCliProcess(child);
  }

  for (const built of [false, true]) {
    for (const fixture of API_COMMAND_FIXTURES) {
      test(`${built ? 'built/node' : 'source/bun'}: ${fixture.command}`, async () => {
        const result = await run([...fixture.command.split(' '), ...(fixture.args ?? []), '--yes'], built);
        expect(result.code, result.stdout + result.stderr).toBe(0);
        expect(result.stderr).toBe('');
        if (fixture.chat) {
          expect(JSON.parse(result.stdout)).toEqual({ chatId: 'chat_1', text: 'Hallo Welt' });
          expect(lastBody).toEqual(fixture.body);
          expect(lastAuthorization).toBe('Bearer test_key');
        } else if (fixture.stream) {
          expect(result.stdout.trim().split('\n').map((line) => JSON.parse(line))).toEqual([{ type: 'text.delta', text: 'Hallo 🌍' }, { type: 'done' }]);
        } else {
          expect(JSON.parse(result.stdout)).toEqual({
            method: fixture.method ?? 'GET', path: fixture.path,
            query: fixture.query ?? {}, body: fixture.body ?? null, authorization: 'Bearer test_key',
          });
        }
      });
    }
  }

  test('built help uses the current runner in usage, flags and examples', async () => {
    const child = Bun.spawn(['node', 'dist/run.js', 'geo', 'scans', 'start', '-h'], {
      cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
      env: { ...process.env, npm_command: 'exec', npm_config_user_agent: 'npm/11' },
    });
    const result = await readCliProcess(child);
    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout).toContain('Usage: npx notra geo scans start');
    expect(result.stdout).toContain('`npx notra geo engines`');
    expect(result.stdout).toContain('npx notra geo scans start project_1');
    expect(result.stdout).not.toContain('<%=');
  });

  test('generated help shows body overrides, scheduling and stream options', async () => {
    for (const [command, flag] of [
      ['skills update', '--new-name'],
      ['posts schedule', '--scheduled-at'],
      ['agents events', '--start-index'],
      ['autopilot run', '--kind'],
      ['autopilot settings show', '--project-id'],
      ['autopilot settings update', 'welcome DM'],
    ] as const) {
      for (const built of [false, true]) {
        const result = await run([...command.split(' '), '--help'], built);
        expect(result.code, result.stderr).toBe(0);
        expect(result.stdout).toContain(`Usage: notra ${command}`);
        expect(result.stdout).toContain(flag);
        expect(result.stdout).not.toContain('<%=');
      }
    }
  });

  test('body stdin, field overrides and explicit false preserve nested data', async () => {
    const result = await run(['chats', 'create', '--body-file', '-', '--message', 'Override', '--no-enable-thinking', '--yes'], false,
      JSON.stringify({ message: 'Original', enableThinking: true, context: [{ type: 'mcp-server', integrationId: 'mcp_1', name: 'Tools' }] }));
    expect(result.code, result.stdout).toBe(0);
    expect(JSON.parse(result.stdout).text).toBe('Hallo Welt');
    expect(lastBody).toEqual({ message: 'Override', enableThinking: false, context: [{ type: 'mcp-server', integrationId: 'mcp_1', name: 'Tools' }] });
  });

  test('chat approvals and agent input responses preserve their request bodies', async () => {
    const approvals = { approvals: [{ id: 'approval_1', approved: true }] };
    const chat = await run(['chats', 'message', 'chat_1', '--body-file', '-', '--yes'], false, JSON.stringify(approvals));
    expect(chat.code, chat.stdout).toBe(0);
    expect(lastBody).toEqual(approvals);

    const responses = { inputResponses: [{ requestId: 'request_1', optionId: 'approve' }] };
    const agent = await run(['agents', 'message', 'session_1', '--body-file', '-', '--yes'], false, JSON.stringify(responses));
    expect(agent.code, agent.stdout).toBe(0);
    expect(lastBody).toEqual(responses);
  });

  test('source and packaged chat replies expose approvals that can be sent back', async () => {
    chatApproval = true;
    try {
      for (const built of [false, true]) {
        const reply = await run(['chats', 'create', '--message', 'Publish this post', '--yes'], built);
        expect(reply.code, reply.stdout).toBe(0);
        const result = JSON.parse(reply.stdout);
        expect(result).toEqual({
          chatId: 'chat_1', text: 'Please approve publishing.',
          pendingApprovals: [{ id: 'approval_1', toolCallId: 'call_1', toolName: 'publishPost', input: { postId: 'post_1' } }],
        });
        chatApproval = false;
        const approvals = result.pendingApprovals.map(({ id }: PendingChatApproval) => ({ id, approved: true }));
        const continued = await run(['chats', 'message', result.chatId, '--approvals', JSON.stringify(approvals), '--yes'], built);
        expect(continued.code, continued.stdout).toBe(0);
        expect(lastBody).toEqual({ approvals });
        chatApproval = true;
      }
    } finally { chatApproval = false; }
  });

  test('skill content files and post markdown stdin are accepted', async () => {
    const path = join(directory, 'skill.md');
    await Bun.write(path, '# Write naturally');
    const skill = await run(['skills', 'create', '--name', 'natural', '--description', 'Natural prose', '--content-file', path]);
    expect(skill.code, skill.stdout).toBe(0);
    expect(JSON.parse(skill.stdout).body.content).toBe('# Write naturally');
    const post = await run(['posts', 'create', '--title', 'Draft', '--content-type', 'blog_post', '--markdown-file', '-'], false, '# Markdown');
    expect(post.code, post.stdout).toBe(0);
    expect(JSON.parse(post.stdout).body.markdown).toBe('# Markdown');
  });

  test('public organization feedback works without authentication', async () => {
    const result = await run(['feedback', 'submit-public', 'acme', '--message', 'A bug'], false, undefined, false);
    expect(result.code, result.stdout).toBe(0);
    expect(JSON.parse(result.stdout).authorization).toBeNull();
  });

  test('source and packaged scheduling accept UTC offsets from flags and JSON', async () => {
    for (const built of [false, true]) {
      const scheduledAt = '2027-01-01T08:00:00+01:00';
      const result = await run(['posts', 'schedule', 'post_1', '--scheduled-at', scheduledAt], built);
      expect(result.code, result.stdout).toBe(0);
      expect(JSON.parse(result.stdout).body.scheduledAt).toBe(scheduledAt);

      const input = { scheduledAt: '2027-01-01T08:00:00.123-07:00', timeZone: 'America/Los_Angeles' };
      const json = await run(['posts', 'schedule', 'post_1', '--body-file', '-'], built, JSON.stringify(input));
      expect(json.code, json.stdout).toBe(0);
      expect(JSON.parse(json.stdout).body).toEqual(input);

      const clear = { ...input, destinations: [] };
      const cleared = await run(['posts', 'schedule', 'post_1', '--body-file', '-'], built, JSON.stringify(clear));
      expect(cleared.code, cleared.stdout).toBe(0);
      expect(JSON.parse(cleared.stdout).body).toEqual(clear);
    }
  });

  test('post generation accepts full source selection and merges explicit integration flags', async () => {
    const input = {
      contentType: 'changelog', timezone: 'UTC',
      integrations: { linear: ['linear_1'] },
      github: { repositories: [{ owner: 'acme', repo: 'app' }] },
      dataPoints: { includeCommits: false, includePullRequests: true },
      selectedItems: { commitShas: ['sha_1'], pullRequestNumbers: [{ repositoryId: 'repo_1', number: 7 }] },
    };
    for (const built of [false, true]) {
      const result = await run(['posts', 'generate', '--body-file', '-', '--github-integration', 'repo_1', '--timezone', 'Europe/Berlin'], built, JSON.stringify(input));
      expect(result.code, result.stdout).toBe(0);
      expect(JSON.parse(result.stdout).jobId).toBe('job_1');
      expect(lastBody).toEqual({
        contentType: input.contentType, timezone: 'Europe/Berlin',
        dataPoints: input.dataPoints, selectedItems: input.selectedItems,
        integrations: { github: ['repo_1'], linear: ['linear_1'] },
      });
    }
  });

  test('post generation accepts a single pull request and a writing brief', async () => {
    const pullRequest = { owner: 'acme', repo: 'blog', number: 42 };
    const result = await run(['posts', 'generate', '--body-file', '-', '--brief', 'Explain the migration'], true,
      JSON.stringify({ contentType: 'changelog', pullRequest }));
    expect(result.code, result.stdout).toBe(0);
    expect(lastBody).toEqual({ contentType: 'changelog', pullRequest, brief: 'Explain the migration' });

    const before = requests;
    const invalid = await run(['posts', 'generate', '--body-file', '-', '--github-integration', 'repo_1'], true,
      JSON.stringify({ contentType: 'changelog', pullRequest }));
    expect(invalid.code).toBe(2);
    expect(requests).toBe(before);
  });

  test('post updates can replace or clear credited authors', async () => {
    for (const [flags, authorIds] of [
      [['--author-id', 'site:jamie', '--author-id', 'member_1'], ['site:jamie', 'member_1']],
      [['--clear-authors'], []],
    ] as const) {
      const result = await run(['posts', 'update', 'post_1', ...flags], true);
      expect(result.code, result.stdout).toBe(0);
      expect(lastBody).toEqual({ metadata: { authorIds } });
    }
  });

  test('traffic setup can request the web key for a particular project', async () => {
    const result = await run(['geo', 'traffic', 'setup', '--project-id', 'project_1'], true);
    expect(result.code, result.stdout).toBe(0);
    expect(JSON.parse(result.stdout)).toMatchObject({ webKey: publicWebKey, webSnippet });
  });

  test('interactive traffic setup prints public browser setup even without --json', async () => {
    const child = Bun.spawn([
      'node', '--import', 'data:text/javascript,process.stdout.isTTY=true',
      'dist/run.js', 'geo', 'traffic', 'setup', '--project-id', 'project_1', '--base-url', server.url.href,
    ], {
      cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
      env: { ...process.env, HOME: directory, XDG_CONFIG_HOME: directory, NOTRA_API_KEY: 'test_key', NOTRA_ORGANIZATION_ID: undefined },
    });
    child.stdin.end();
    const result = await readCliProcess(child);
    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout).toContain(`Public website analytics key: ${publicWebKey}`);
    expect(result.stdout).toContain(webSnippet);
    expect(result.stdout).toContain('Read NOTRA_GEO_TOKEN from the environment.');
  });

  test('GEO settings sends only an explicit full document and never fills values from stale reads', async () => {
    const before = requests;
    const args = ['geo', 'settings', 'update', 'project_1', '--config-file', '-'];
    const partial = await run(args, true,
      JSON.stringify({ enabled: false, domains: ['www.example.com'] }));
    expect(partial.code, partial.stdout).toBe(2);
    expect(partial.stdout).toContain('requires a complete settings document');
    expect(requests).toBe(before);
    const body = {
      companyName: 'Acme', aliases: [], languages: ['en'], engines: ['openai/chatgpt'],
      enforceZdr: false, nonZdrApprovedEngines: [], enabled: false, scanIntervalHours: 24,
      domains: ['www.example.com'],
    };
    const full = await run(args, true, JSON.stringify(body));
    expect(full.code, full.stdout).toBe(0);
    expect(requests - before).toBe(1);
    expect(JSON.parse(full.stdout)).toMatchObject({ method: 'PATCH', body });
  });

  test('competitor summaries keep the share denominator across all brands', async () => {
    const result = await run(['geo', 'visibility', 'competitor-share', 'project_1', '--brand', 'acme', '--include-trends'], true);
    expect(result.code, result.stdout).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({
      configured: true, organization: POST_GENERATION_RESPONSE.organization, totalBrands: 51, totalMentions: 102,
      points: [{ brand: 'Acme', mentions: 1, share: 0.0098, trend: [
        { day: '2026-12-01', value: 0 }, { day: '2026-12-02', value: 0.5 },
      ] }],
      otherBrands: { count: 50, mentions: 101, share: 0.9902 },
      timeseries: [{ brand: 'Acme', day: '2026-12-02', mentions: 1 }],
    });
  });

  test('live publishing, billed GEO runs and guarded merges cannot run without confirmation', async () => {
    const before = requests;
    for (const command of [
      ['sites', 'publish-design', 'site_1'],
      ['geo', 'personas', 'run', 'project_1', 'persona_1'],
      ['geo', 'briefs', 'approve', 'project_1', 'brief_1'],
      ['geo', 'name-collisions', 'dismiss', 'project_1', 'collision_1'],
      ['geo', 'personas', 'restore', 'project_1', 'persona_1'],
      ['autopilot', 'findings', 'merge', 'finding_1', '--head-sha', 'abcdef123456'],
      ['autopilot', 'findings', 'hold', 'finding_1'],
      ['autopilot', 'rules', 'add', '--text', 'Do not write about pricing'],
      ['api', 'call', 'publishSite', '--param', 'siteId=site_1', '--body-file', '-'],
      ['api', 'request', 'POST', '/v1/sites/site_1/publish'],
    ]) {
      const result = await run(command, true, '{}');
      expect(result.code, result.stdout).toBe(2);
      expect(result.stdout + result.stderr).toContain('Confirmation required');
    }
    const missingHead = await run(['autopilot', 'findings', 'merge', 'finding_1', '--yes'], true);
    expect(missingHead.code, missingHead.stdout).toBe(2);
    expect(missingHead.stdout + missingHead.stderr).toContain('headSha');
    expect(requests).toBe(before);
  });

  test('integration flags replace legacy or stored selectors without losing the other source', async () => {
    for (const built of [false, true]) {
      const legacy = { contentType: 'changelog', repositoryIds: ['old_repo'], linearIntegrationIds: ['old_linear'] };
      const result = await run([
        'posts', 'generate', '--body-file', '-', '--github-integration', 'repo_1', '--linear-integration', 'linear_1',
      ], built, JSON.stringify(legacy));
      expect(result.code, result.stdout).toBe(0);
      expect(lastBody).toEqual({ contentType: 'changelog', integrations: { github: ['repo_1'], linear: ['linear_1'] } });

      const stored = { contentType: 'changelog', integrations: { github: ['old_repo'], linear: ['linear_1'] } };
      const updated = await run(['posts', 'generate', '--body-file', '-', '--github-integration', 'repo_1'], built, JSON.stringify(stored));
      expect(updated.code, updated.stdout).toBe(0);
      expect(lastBody).toEqual({ contentType: 'changelog', integrations: { github: ['repo_1'], linear: ['linear_1'] } });
    }
  });

  test('body-only generation preserves valid selector combinations', async () => {
    for (const selectors of [
      { github: { repositories: [{ owner: 'acme', repo: 'app' }] }, integrations: { linear: ['linear_1'] } },
      { repositoryIds: ['repo_1'], linearIntegrationIds: ['linear_1'] },
      { integrations: { github: ['repo_1'], linear: ['linear_1'] } },
    ]) {
      const input = { contentType: 'changelog', ...selectors };
      for (const built of [false, true]) {
        const result = await run(['posts', 'generate', '--body-file', '-'], built, JSON.stringify(input));
        expect(result.code, result.stdout).toBe(0);
        expect(lastBody).toEqual(input);
      }
    }
  });

  test('conflicting generation selectors fail locally without overrides', async () => {
    for (const selectors of [
      { repositoryIds: ['repo_1'], integrations: { github: ['repo_2'] } },
      { repositoryIds: ['repo_1'], github: { repositories: [{ owner: 'acme', repo: 'app' }] } },
      { integrations: { github: ['repo_1'] }, github: { repositories: [{ owner: 'acme', repo: 'app' }] } },
      { linearIntegrationIds: ['linear_1'], integrations: { linear: ['linear_2'] } },
    ]) {
      for (const built of [false, true]) {
        const before = requests;
        const result = await run(['posts', 'generate', '--body-file', '-'], built, JSON.stringify({ contentType: 'changelog', ...selectors }));
        expect(result.code, result.stdout).toBe(2);
        expect(JSON.parse(result.stdout).error).toContain('Provide only one');
        expect(requests).toBe(before);
      }
    }
  });

  test('source and packaged GEO snapshot report optional warnings', async () => {
    serveSnapshot = true;
    try {
      for (const built of [false, true]) {
        const result = await run(['geo', 'snapshot', 'project_1', '--days', '30'], built);
        expect(result.code, result.stdout).toBe(0);
        const snapshot = JSON.parse(result.stdout);
        expect(snapshot.warnings).toHaveLength(7);
        expect(snapshot.visibility.mentionRate).toBe(0);
        expect(snapshot.recommendedNextActions[0].action).toBe('run_geo_scan');
      }
    } finally { serveSnapshot = false; }
  });

  test('chat stream failures propagate to the CLI exit code', async () => {
    chatError = true;
    try {
      const result = await run(['chats', 'create', '--message', 'Hello', '--yes']);
      expect(result.code).toBe(1);
      expect(JSON.parse(result.stdout).error).toBe('No credits');
    } finally { chatError = false; }
  });

  test('agent events replay from the tail and report the tail index on stderr', async () => {
    const result = await run(['agents', 'events', 'session_1', '--start-index', '-10', '--include-tail-index', '1']);
    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout.trim().split('\n').map((line) => JSON.parse(line))).toEqual([
      { type: 'text.delta', text: 'Hallo 🌍' },
      { type: 'done' },
    ]);
    expect(result.stderr).toContain('{"tailIndex":41}');
  });

  test('live event streams emit a JSON timeout error after partial output', async () => {
    streamHang = true;
    try {
      const result = await run(['agents', 'events', 'session_1', '--timeout', '1']);
      expect(result.code, result.stdout).toBe(6);
      const lines = result.stdout.trim().split('\n').map((line) => JSON.parse(line));
      expect(lines[0]).toEqual({ type: 'pending' });
      expect(lines[1].error).toBe('Request timed out.');
    } finally { streamHang = false; }
  });

  test('source and packaged event streams fail on malformed and oversized events', async () => {
    try {
      for (const payload of ['not-json\n', '{"type":"partial"', 'x'.repeat(MAX_NDJSON_EVENT_BYTES + 1)]) {
        streamPayload = payload;
        for (const built of [false, true]) {
          const result = await run(['agents', 'events', 'session_1'], built);
          expect(result.code, result.stdout).toBe(1);
          expect(result.stderr).toBe('');
          const lines = result.stdout.trim().split('\n').map((line) => JSON.parse(line));
          expect(lines).toHaveLength(2);
          expect(lines[0]).toEqual({ type: 'pending' });
          expect(lines[1].error).toBe('The Notra API returned an invalid NDJSON event.');
        }
      }
    } finally { streamPayload = undefined; }
  });

  test('source and packaged event streams exit with a network error after a disconnect', async () => {
    const interrupted = await startInterruptedStreamServer();
    try {
      for (const built of [false, true]) {
        const result = await run(['agents', 'events', 'session_1'], built, undefined, true, interrupted.baseUrl);
        expect(result.code, result.stdout).toBe(6);
        expect(result.stderr).toBe('');
        const lines = result.stdout.trim().split('\n').map((line) => JSON.parse(line));
        expect(lines[0]).toEqual({ type: 'pending' });
        expect(lines[1].error).toBe('Could not reach the Notra API.');
      }
    } finally {
      interrupted.server.close();
    }
  });

  test('source and packaged buffered responses use the same network exit code', async () => {
    const interrupted = await startInterruptedStreamServer();
    try {
      for (const built of [false, true]) {
        const result = await run(['skills', 'list'], built, undefined, true, interrupted.baseUrl);
        expect(result.code, result.stdout).toBe(6);
        expect(JSON.parse(result.stdout).error).toBe('Could not reach the Notra API.');
        expect(result.stderr).toBe('');
      }
    } finally {
      interrupted.server.close();
    }
  });

  test('authenticated commands reject missing credentials', async () => {
    const before = requests;
    const result = await run(['skills', 'list'], false, undefined, false);
    expect(result.code).toBe(3);
    expect(JSON.parse(result.stdout).error).toContain('Not signed in');
    expect(requests).toBe(before);
  });

  test('destructive and billable commands cannot run noninteractively without --yes', async () => {
    for (const args of [
      ['skills', 'delete', 'humanizer'], ['posts', 'schedule-cancel', 'post_1'],
      ['webhooks', 'endpoints', 'delete', 'endpoint_1'], ['chats', 'create', '--message', 'Hello'],
      ['agents', 'create', '--message', 'Hello'], ['api', 'call', 'createChat', '--body-file', '-'],
      ['api', 'request', 'POST', '/v2/eve/v1/session', '--body-file', '-'],
      ['geo', 'scans', 'start', 'project_1', '--prompt', 'prompt_1'], ['schedules', 'run', 'schedule_1'],
      ['api', 'call', 'deletePost', '--param', 'postId=post_1'],
      ['api', 'request', 'DELETE', '/v1/posts/post_1'],
      ['api', 'call', 'runSchedule', '--param', 'scheduleId=schedule_1'], ['brands', 'colors', 'delete', 'brand_1', 'color_1'],
      ['api', 'request', 'POST', '/v1/projects/project_1/geo/scans/prompts/prompt_1'],
      ['geo', 'prompts', 'suggestions', 'dismiss', 'project_1', 'suggestion_1'],
      ['api', 'call', 'mergeAutopilotFinding', '--param', 'findingId=finding_1', '--body-file', '-'],
      ['api', 'request', 'POST', '/v1/autopilot/findings/finding_1/merge', '--body-file', '-'],
      ['api', 'call', 'writeAutopilotFinding', '--param', 'findingId=finding_1'],
      ['api', 'call', 'requestAutopilotChanges', '--param', 'findingId=finding_1', '--body-file', '-'],
      ['api', 'call', 'dismissAutopilotFinding', '--param', 'findingId=finding_1', '--body-file', '-'],
      ['sites', 'settings', 'site_1', '--no-hosted-site-enabled'],
      ['alerts', 'delete', 'alert_1'],
      ['alerts', 'create', '--name', 'Drop', '--source', '{"signal":"visibility_drop","threshold":10}', '--actions', '{"slack":true,"email":false,"webhook":false}'],
      ['alerts', 'update', 'alert_1', '--name', 'Drop', '--source', '{"signal":"visibility_drop","threshold":10}', '--actions', '{"slack":true,"email":false,"webhook":false}'],
      ['geo', 'search-console', 'select', 'project_1', '--site-url', 'sc-domain:acme.com'],
      ['geo', 'products', 'delete', 'project_1', 'product_1'],
      ['geo', 'whats-next', 'done', 'project_1', '--key', 'gap:prompt:p1', '--url', 'https://acme.com/crm', '--recheck'],
      ['geo', 'translations', 'translate', 'project_1'],
      ['api', 'call', 'translateGeoPrompts', '--param', 'projectId=project_1', '--body-file', '-'],
      ['geo', 'search-console', 'data', 'project_1', '--no-enabled'],
      ['geo', 'search-console', 'disconnect', 'project_1'],
      ['geo', 'bing', 'disconnect', 'project_1'],
      ['geo', 'translations', 'reset', 'project_1', 'German', 'prompt_1'],
      ['api', 'request', 'DELETE', '/v1/projects/project_1/geo/bing-webmaster/connection'],
    ]) {
      const before = requests;
      const result = await run(args, false, '{"message":"Hello"}');
      expect(result.code, result.stdout).toBe(2);
      expect(JSON.parse(result.stdout).error).toContain('Confirmation required');
      expect(requests).toBe(before);
    }
  });

  test('settings reads and safe writes need no confirmation; invalid settings never reach the API', async () => {
    for (const args of [
      ['members', 'list'], ['alerts', 'destinations'],
      ['geo', 'whats-next', 'done', 'project_1', '--key', 'readiness:llms-txt', '--recheck'],
      ['geo', 'search-console', 'sync', 'project_1'], ['geo', 'competitors', 'ignore', 'project_1', '--name', 'Initech', '--ignored'],
    ]) {
      const result = await run(args);
      expect(result.code, result.stdout).toBe(0);
    }
    const hostedOff = await run(['sites', 'settings', 'site_1', '--no-hosted-site-enabled', '--yes']);
    expect(hostedOff.code, hostedOff.stdout).toBe(0);
    expect(lastBody).toEqual({ hostedSiteEnabled: false, confirm: true });
    const renamed = await run(['sites', 'settings', 'site_1', '--name', 'Blog', '--yes']);
    expect(renamed.code, renamed.stdout).toBe(0);
    expect(lastBody).toEqual({ name: 'Blog' });
    const before = requests;
    for (const args of [
      ['sites', 'settings', 'site_1'],
      ['sites', 'settings', 'site_1', '--body-file', '-'],
      ['alerts', 'create', '--name', 'Drop', '--source', '{"signal":"unknown"}', '--actions', '{"slack":true,"email":false,"webhook":false}'],
      ['geo', 'translations', 'translate', 'project_1', '--body-file', '-'],
    ]) {
      const result = await run([...args, '--yes'], false, '{"previewPassword":"secret","confirm":false}');
      expect(result.code, result.stdout).toBe(2);
    }
    for (const args of [
      ['geo', 'translations', 'reset', 'project_1', '..', 'prompt_1'],
      ['api', 'call', 'resetGeoPromptTranslation', '--param', 'projectId=project_1', '--param', 'language=..', '--param', 'promptId=prompt_1'],
    ]) {
      const result = await run([...args, '--yes']);
      expect(result.code, result.stdout).toBe(2);
    }
    const explicitFalse = await run(['geo', 'translations', 'translate', 'project_1', '--body-file', '-', '--yes'], false, '{"confirm":false}');
    expect(explicitFalse.code, explicitFalse.stdout).toBe(2);
    expect(requests).toBe(before);
  });

  test('outreach sends, deletes and disconnects ask for --yes; undo-later does not', async () => {
    for (const args of [
      ['autopilot', 'outreach', 'send', 'pitch_1'],
      ['autopilot', 'outreach', 'delete', 'pitch_1'],
      ['autopilot', 'outreach', 'mailbox', 'disconnect'],
      ['api', 'call', 'sendOutreachPitch', '--param', 'pitchId=pitch_1', '--body-file', '-'],
      ['api', 'request', 'POST', '/v1/autopilot/outreach/pitches/pitch_1/send', '--body-file', '-'],
    ]) {
      const before = requests;
      const result = await run(args, false, '{}');
      expect(result.code, result.stdout).toBe(2);
      expect(JSON.parse(result.stdout).error).toContain('Confirmation required');
      expect(requests).toBe(before);
    }

    const undo = await run(['autopilot', 'outreach', 'undo-later', 'pitch_1']);
    expect(undo.code, undo.stdout + undo.stderr).toBe(0);
    expect(JSON.parse(undo.stdout)).toMatchObject({
      method: 'DELETE',
      path: '/v1/autopilot/outreach/pitches/pitch_1/later',
    });
  });

  test('Autopilot settings and option discovery are read-only and do not require confirmation', async () => {
    for (const options of [undefined, 'publishing', 'schedule', 'usage']) {
      const result = await run(['autopilot', 'settings', 'show', ...(options ? ['--options', options] : [])]);
      expect(result.code, result.stdout).toBe(0);
      expect(JSON.parse(result.stdout)).toMatchObject({
        method: 'GET', path: '/v1/autopilot/settings', query: options ? { options } : {}, body: null,
      });
    }
  });

  test('workflow steps are available offline and include settings and branches', async () => {
    const before = requests;
    const result = await run(['autopilot', 'workflows', 'steps'], true, undefined, false);
    expect(result.code).toBe(0);
    const { steps } = JSON.parse(result.stdout);
    expect(steps).toHaveLength(9);
    expect(steps).toContainEqual(expect.objectContaining({ type: 'autopilot.decide', sourcePort: ['yes', 'no'] }));
    expect(steps).toContainEqual(expect.objectContaining({ type: 'core.trigger', output: ['startedAt', 'trigger', 'input'] }));
    expect(steps).toContainEqual(expect.objectContaining({ type: 'autopilot.compare-visibility', output: expect.arrayContaining(['behind', 'summary']) }));
    expect(steps).toContainEqual(expect.objectContaining({ type: 'autopilot.check-links', output: expect.arrayContaining(['brokenCount', 'report']) }));
    expect(result.stdout).toContain('geo prompts list <projectId>');
    expect(result.stdout).toContain('{{nodes.geo.output.behind}}');
    expect(result.stdout).toContain('{{nodes.links.output.brokenCount}}');
    expect(result.stdout).toContain('maxPages');
    expect(requests).toBe(before);
  });

  test('workflow creation from a file and a one-step edit from stdin keep JSON and review instructions separate', async () => {
    const path = join(directory, 'workflow.json');
    await Bun.write(path, JSON.stringify(workflow));
    const project = ['--project-id', 'project_1'];
    const created = await run(['autopilot', 'workflows', 'create', ...project, '--body-file', path, '--yes']);
    expect(created.code, created.stdout).toBe(0);
    expect(JSON.parse(created.stdout)).toMatchObject({
      method: 'POST', path: '/v1/autopilot/workflows', query: { projectId: 'project_1' }, body: workflow,
    });
    expect(created.stderr).toContain('owner or admin');
    const read = await run(['autopilot', 'workflows', 'get', 'wf', ...project], true);
    const { definition } = JSON.parse(read.stdout);
    expect(definition).toEqual(workflow);
    definition.nodes[1].config.days = 30;
    const before = requests;
    const edited = await run(['autopilot', 'workflows', 'edit', 'wf', ...project, '--body-file', '-', '--yes'],
      true, JSON.stringify({ nodes: definition.nodes }));
    expect(edited.code, edited.stdout).toBe(0);
    expect(requests - before).toBe(2);
    expect(JSON.parse(edited.stdout)).toMatchObject({
      method: 'PUT', path: '/v1/autopilot/workflows/wf', query: { projectId: 'project_1' },
    });
    expect(lastBody).toEqual(definition);
    expect(edited.stderr).toContain('dashboard');
  });

  test('workflow saves with --json require --yes even on a terminal', async () => {
    const before = requests;
    const path = join(directory, 'terminal-workflow.json');
    await Bun.write(path, JSON.stringify(workflow));
    const child = Bun.spawn([
      'node', '--import', 'data:text/javascript,process.stdout.isTTY=true;process.stdin.isTTY=true',
      'dist/run.js', 'autopilot', 'workflows', 'create', '--body-file', path, '--json', '--base-url', server.url.href,
    ], {
      cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
      env: { ...process.env, HOME: directory, XDG_CONFIG_HOME: directory, NOTRA_API_KEY: 'test_key', NOTRA_BASE_URL: undefined, NOTRA_ORGANIZATION_ID: undefined },
    });
    child.stdin.write('n\n');
    child.stdin.end();
    const result = await readCliProcess(child);
    expect(result.code).toBe(2);
    expect(JSON.parse(result.stdout).error).toContain('Confirmation required');
    expect(requests).toBe(before);
  });

  test('workflow writes require confirmation, reject activation fields and stop after a failed read', async () => {
    const before = requests;
    for (const args of [
      ['autopilot', 'workflows', 'create'], ['autopilot', 'workflows', 'edit', 'wf'],
      ['api', 'call', 'createAutopilotWorkflow'], ['api', 'request', 'PUT', '/v1/autopilot/workflows/wf'],
    ]) {
      const result = await run([...args, '--body-file', '-'], false, JSON.stringify(workflow));
      expect(result.code).not.toBe(0);
      expect(result.stdout).toContain('--yes');
    }
    const edit = ['autopilot', 'workflows', 'edit', 'wf', '--body-file', '-', '--yes'];
    for (const input of [{}, { ...workflow, enabled: true }, { nodes: [] }]) {
      expect((await run(edit, false, JSON.stringify(input))).code).not.toBe(0);
    }
    expect(requests).toBe(before);
    const missing = await run(edit, false, JSON.stringify({ name: 'Rename' }));
    expect(missing.code).toBe(5);
    expect(requests).toBe(before + 1);
  });

  test('Autopilot settings preserve empty lists, nested filters and field overrides from stdin', async () => {
    const body = {
      siteId: 'site_1', dailyBrief: false, draftEmails: 'always', slackBriefStyle: 'single', slackBriefMentions: [],
      reviewers: [], releaseFilters: { paths: { 'acme/docs': ['docs/**'] }, excludedAuthors: [], repositories: ['acme/docs'] },
    };
    const result = await run(['autopilot', 'settings', 'update', '--body-file', '-', '--daily-brief', '--yes'], true, JSON.stringify(body));
    expect(result.code, result.stdout).toBe(0);
    expect(lastBody).toEqual({ ...body, dailyBrief: true });
  });

  test('Autopilot settings reject invalid inputs and unconfirmed changes before sending requests', async () => {
    const before = requests;
    for (const args of [
      ['show', '--options', 'unknown'],
      ['show', '--project-id', ''],
      ['update'],
      ['update', '--slack', '{"channelId":"me"}'],
      ['update', '--repository', '{"owner":"acme","name":"docs"}'],
      ['update', '--no-reset-onboarding'],
      ['update', '--reset-onboarding', '--no-enabled'],
      ['update', '--body-file', '-', '--site-id', 'null'],
    ]) {
      const result = await run(['autopilot', 'settings', ...args, '--yes'], false, '{"resetOnboarding":true}');
      expect(result.code, result.stdout).toBe(2);
    }
    for (const args of [
      ['autopilot', 'settings', 'update', '--reset-onboarding'],
      ['api', 'call', 'updateAutopilotSettings', '--param', 'projectId=project_1', '--body-file', '-'],
      ['api', 'request', 'PATCH', '/v1/autopilot/settings', '--body-file', '-'],
    ]) {
      const result = await run(args, false, '{"resetOnboarding":true}');
      expect(result.code, result.stdout).toBe(2);
      expect(JSON.parse(result.stdout).error).toContain('Confirmation required');
    }
    expect(requests).toBe(before);
  });

  test('Autopilot status needs no confirmation, but all run-control commands do', async () => {
    const status = await run(['autopilot', 'status']);
    expect(status.code, status.stdout).toBe(0);
    expect(JSON.parse(status.stdout).path).toBe('/v1/autopilot/status');

    for (const args of [
      ['autopilot', 'run'], ['autopilot', 'stop', 'run_1'], ['autopilot', 'run-workflow', 'workflow_1'],
      ['api', 'call', 'startAutopilotRun', '--body-file', '-'],
      ['api', 'call', 'stopAutopilotRun', '--param', 'runId=run_1'],
      ['api', 'call', 'startAutopilotWorkflowRun', '--param', 'workflowId=workflow_1'],
      ['api', 'request', 'POST', '/v1/autopilot/runs'],
      ['api', 'request', 'POST', '/v1/autopilot/runs/run_1/stop'],
      ['api', 'request', 'POST', '/v1/autopilot/workflows/workflow_1/run'],
    ]) {
      const before = requests;
      const result = await run(args, false, '{}');
      expect(result.code, result.stdout).toBe(2);
      expect(JSON.parse(result.stdout).error).toContain('Confirmation required');
      expect(requests).toBe(before);
    }
    const stopped = await run(['api', 'request', 'POST', '/v1/autopilot/runs/run_1/stop', '--yes']);
    expect(stopped.code, stopped.stdout).toBe(0);
    expect(JSON.parse(stopped.stdout).path).toBe('/v1/autopilot/runs/run_1/stop');
  });

  test('Autopilot rejects invalid run kinds and missing IDs before making requests', async () => {
    const before = requests;
    for (const args of [
      ['autopilot', 'run', '--kind', 'unknown', '--yes'],
      ['autopilot', 'stop', '--yes'],
      ['autopilot', 'run-workflow', '--yes'],
    ]) {
      const result = await run(args);
      expect(result.code, result.stdout).toBe(2);
    }
    expect(requests).toBe(before);
  });

  test('invalid requests fail locally with usage errors', async () => {
    for (const args of [
      ['posts', 'create', '--title', 'Draft', '--content-type', 'image'],
      ['posts', 'create', '--title', '', '--content-type', 'blog_post'],
      ['posts', 'create', '--title', 'Draft'],
      ['posts', 'create', '--title', 'Draft', '--content-type', 'linkedin_post', '--slug', 'not-allowed'],
      ['posts', 'schedule', 'post_1', '--scheduled-at', '2027-01-01T08:00:00'],
      ['posts', 'schedule', 'post_1', '--scheduled-at', '2027-02-30T08:00:00+01:00'],
      ['posts', 'schedule', 'post_1', '--scheduled-at', '2027-01-01T08:00:00+25:00'],
      ['posts', 'schedule', 'post_1', '--scheduled-at', 'not-a-date'],
      ['skills', 'update', 'humanizer'],
      ['skills', 'create', '--name', 'Bad Name'],
      ['webhooks', 'endpoints', 'create', '--url', 'not-a-url', '--events', 'invalid'],
      ['webhooks', 'endpoints', 'create', '--url', 'http://example.com/hooks', '--events', 'post.created'],
      ['geo', 'sentiment', 'get', 'project_1', '--days', '0'],
      ['geo', 'sentiment', 'get', 'project_1', '--from', 'not-a-date'],
      ['geo', 'visibility', 'prompt-summaries', 'project_1', '--mentioned', 'maybe'],
      ['event-triggers', 'create', '--targets', '{broken'],
      ['chats', 'create', '--yes'],
      ['chats', 'create', '--approvals', '[{"id":"approval_1","approved":true}]', '--yes'],
      ['chats', 'message', 'chat_1', '--message', 'Hi', '--approvals', '[{"id":"approval_1","approved":true}]', '--yes'],
      ['agents', 'message', 'session_1', '--yes'],
      ['agents', 'message', 'session_1', '--input-responses', '[]', '--yes'],
      ['skills', 'create', '--body-file', '-'],
      ['skills', 'create', '--name', 'humanizer', '--content', 'a', '--content-file', 'b'],
      ['geo', 'prompts', 'suggestions', 'accept', 'project_1'],
      ['geo', 'engines'],
      ['geo', 'gaps', 'update', 'project_1', 'prompt_1'],
      ['geo', 'briefs', 'update', 'project_1', 'brief_1'],
      ['geo', 'briefs', 'update', 'project_1', 'brief_1', '--sections', '[]'],
      ['geo', 'briefs', 'update', 'project_1', 'brief_1', '--expected-updated-at', '2026-11-01T00:00:00Z'],
      ['geo', 'scans', 'start', 'project_1', '--prompt', '', '--yes'],
      ['schedules', 'runs', 'schedule_1', '--limit', '51'],
      ['brands', 'colors', 'create', 'brand_1', '--light-value', 'blue'],
      ['brands', 'colors', 'create', 'brand_1', '--light-value', '#13A0DC', '--role', 'brand'],
      ['brands', 'colors', 'update', 'brand_1', 'color_1'],
      ['integrations', 'activity', 'integration_1', '--type', 'issues'],
      ['integrations', 'activity', 'integration_1', '--since', 'yesterday'],
      ['geo', 'traffic', 'web', 'project_1', '--sites', 'include'],
      ['geo', 'traffic', 'web-breakdowns', 'project_1', '--days', '366'],
      ['geo', 'traffic', 'journey-stats', 'project_1', '--from', 'last-week'],
      ['geo', 'traffic', 'imports'],
    ]) {
      const before = requests;
      const result = await run(args, false, 'null');
      expect(result.code, `${args.join(' ')}: ${result.stdout}`).toBe(2);
      expect(JSON.parse(result.stdout).error).toBeTruthy();
      expect(requests).toBe(before);
    }
  }, 20_000);

  test('API failures retain documented JSON output and exit codes', async () => {
    try {
      for (const [status, exit] of [[401, 3], [403, 3], [404, 5], [429, 4], [500, 1]]) {
        errorStatus = status!;
        const result = await run(['webhooks', 'endpoints', 'list']);
        expect(result.code).toBe(exit!);
        expect(JSON.parse(result.stdout).error).toBe('Mock API error');
        expect(result.stderr).toBe('');
      }
    } finally { errorStatus = 0; }
  });

  test('source and packaged web analytics commands explain the private beta 403', async () => {
    errorStatus = 403;
    errorMessage = 'Web analytics is not available for this workspace yet.';
    try {
      for (const command of ['web', 'web-breakdowns', 'journey-stats', 'imports']) {
        for (const built of [false, true]) {
          const result = await run(['geo', 'traffic', command, 'project_1'], built);
          expect(result.code, result.stdout).toBe(3);
          expect(result.stderr).toBe('');
          const output = JSON.parse(result.stdout);
          expect(output.error).toBe('Web analytics is a private beta that this workspace does not have access to yet.');
          expect(output.detail).toContain('`web-analytics` access');
        }
      }
    } finally {
      errorStatus = 0;
      errorMessage = 'Mock API error';
    }
  });

  test('post updates keep the literal slug "null" and omitted metadata fields', async () => {
    const slug = await run(['posts', 'update', 'post_1', '--slug', 'null']);
    expect(slug.code, slug.stdout + slug.stderr).toBe(0);
    expect(lastBody).toEqual({ slug: 'null' });

    const metadata = { metadata: { coverImage: { url: 'https://example.com/cover.png' } } };
    const updated = await run(['posts', 'update', 'post_1', '--body-file', '-'], false, JSON.stringify(metadata));
    expect(updated.code, updated.stdout + updated.stderr).toBe(0);
    expect(lastBody).toEqual(metadata);
  });

  test('geo traffic log accumulates repeated filters and joins them with commas', async () => {
    const result = await run([
      'geo', 'traffic', 'log', 'project_1',
      '--visitor-types', 'crawler', '--visitor-types', 'ai_referral',
      '--categories', 'training-crawler', '--categories', 'search-index',
    ]);
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(JSON.parse(result.stdout).query).toEqual({
      visitorTypes: 'crawler,ai_referral', categories: 'training-crawler,search-index',
    });
    const comma = await run(['geo', 'traffic', 'log', 'project_1', '--visitor-types', 'crawler,ai_referral']);
    expect(comma.code, comma.stdout + comma.stderr).toBe(0);
    expect(JSON.parse(comma.stdout).query).toEqual({ visitorTypes: 'crawler,ai_referral' });
  });

  test('geo traffic log rejects unknown filter values before sending', async () => {
    const before = requests;
    const result = await run(['geo', 'traffic', 'log', 'project_1', '--visitor-types', 'crawler,robot']);
    expect(result.code).toBe(2);
    expect(result.stdout + result.stderr).toContain('Invalid --visitor-types: robot. Expected one of: crawler, ai_referral.');
    expect(requests).toBe(before);
  });

  test('api call joins repeated string parameter values with commas', async () => {
    const result = await run(['api', 'call', 'listPosts', '--param', 'status=draft', '--param', 'status=published']);
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(JSON.parse(result.stdout).query).toEqual({ status: 'draft,published' });
  });

  test('geo competitors suggestions requires --domain', async () => {
    const before = requests;
    const missing = await run(['geo', 'competitors', 'suggestions', 'project_1']);
    expect(missing.code).toBe(2);
    expect(missing.stdout + missing.stderr).toContain('Missing required flag: --domain');
    expect(requests).toBe(before);

    const result = await run(['geo', 'competitors', 'suggestions', 'project_1', '--domain', 'acme.com']);
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(JSON.parse(result.stdout).query).toEqual({ domain: 'acme.com' });
  });

  test('schedules delete names the schedule in its prompt and exits 1 when declined', async () => {
    const before = requests;
    const child = Bun.spawn([
      'node', '--import', 'data:text/javascript,process.stdout.isTTY=true;process.stdin.isTTY=true',
      'dist/run.js', 'schedules', 'delete', 'sched_abc', '--base-url', server.url.href,
    ], {
      cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
      env: { ...process.env, HOME: directory, XDG_CONFIG_HOME: directory, NOTRA_API_KEY: 'test_key', NOTRA_BASE_URL: undefined, NOTRA_ORGANIZATION_ID: undefined },
    });
    child.stdin.write('n\n');
    child.stdin.end();
    const result = await readCliProcess(child);
    expect(result.code).toBe(1);
    expect(result.stdout + result.stderr).toContain('Delete schedule sched_abc?');
    expect(requests).toBe(before);
  });

  test('delete commands that used confirmDestructive still exit 1 without --yes', async () => {
    for (const args of [
      ['brands', 'delete', 'brand_1'], ['posts', 'delete', 'post_1'],
      ['schedules', 'delete', 'sched_abc'], ['integrations', 'remove', 'integration_1'],
      ['geo', 'competitors', 'delete', 'project_1', 'Initech'],
      ['geo', 'projects', 'delete', 'project_1'], ['geo', 'prompts', 'delete', 'project_1', 'prompt_1'],
      ['geo', 'sequences', 'delete', 'project_1', 'sequence_1'],
    ]) {
      const before = requests;
      const result = await run(args);
      expect(result.code, args.join(' ')).toBe(1);
      expect(JSON.parse(result.stdout).error).toContain('Confirmation required');
      expect(requests).toBe(before);
    }
  });

  test('brands update validates website URLs', async () => {
    const before = requests;
    const invalid = await run(['brands', 'update', 'brand_1', '--website-url', 'not-a-url']);
    expect(invalid.code, invalid.stdout + invalid.stderr).toBe(2);
    expect(requests).toBe(before);

    const valid = await run(['brands', 'update', 'brand_1', '--website-url', 'https://acme.com']);
    expect(valid.code, valid.stdout + valid.stderr).toBe(0);
    expect(lastBody).toEqual({ websiteUrl: 'https://acme.com' });
  });

  test('geo sequences update rejects --body-file with field flags', async () => {
    for (const flags of [['--name', 'Flow'], ['--steps', 'First turn here'], ['--enabled'], ['--step', 'First turn here'], ['--config-file', '-', '--name', 'Flow']]) {
      const before = requests;
      const result = await run(
        ['geo', 'sequences', 'update', 'project_1', 'sequence_1', '--body-file', '-', ...flags],
        false,
        JSON.stringify({ name: 'Flow' }),
      );
      expect(result.code, flags.join(' ')).toBe(2);
      expect(requests).toBe(before);
    }
    const valid = await run(
      ['geo', 'sequences', 'update', 'project_1', 'sequence_1', '--body-file', '-'],
      false,
      JSON.stringify({ name: 'Flow' }),
    );
    expect(valid.code, valid.stdout + valid.stderr).toBe(0);
    expect(lastBody).toEqual({ name: 'Flow' });
  });

});
