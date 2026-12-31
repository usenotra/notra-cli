import { Flags } from '@oclif/core';
import { createApiCommand } from '../../cli/api-command';
import { createPostGenerationRequestSchema } from '../../schemas/posts';
import { getOperation, prepareOperation } from '../../utils/api-command';
import {
  generationFailure,
  generationJob,
  generationStatus,
  queuedJob,
  renderPostGenerate,
} from '../../utils/content-output';
import { isRecord } from '../../utils/records';

export default createApiCommand('createPostGeneration', {
  description: 'Write a blog post, changelog, LinkedIn post, X post or image from connected GitHub or Linear activity. Uses AI credits. A brief guides the writer but cannot replace a source. For a topic without activity see geo briefs create, or use posts create for your own text. Find --project-id with geo projects list. Without a unique match, the draft lands in No project.',
  examples: [
    '<%= config.bin %> posts generate --content-type blog_post --brief "What shipped" --project-id PROJECT_ID --wait',
    `<%= config.bin %> posts generate --content-type blog_post --linear-integration LINEAR_ID --data-points '{"includeLinearData":true}' --wait`,
    '<%= config.bin %> posts generate --content-type changelog --lookback-window last_14_days',
    '<%= config.bin %> posts status JOB_ID --watch',
  ],
  bodySchema: createPostGenerationRequestSchema,
  flags: {
    'github-integration': Flags.string({ description: 'GitHub integration ID. Repeatable. Replaces other GitHub selectors.', multiple: true }),
    'linear-integration': Flags.string({ description: 'Linear integration ID. Repeatable. Replaces other Linear selectors.', multiple: true }),
  },
  flagAliases: { 'brand-identity-id': ['brand'], 'brand-voice-id': ['brand-voice'], 'lookback-window': ['lookback'] },
  body: (body, flags) => {
    const github = flags['github-integration'] as string[] | undefined;
    const linear = flags['linear-integration'] as string[] | undefined;
    if (!github?.length && !linear?.length) return;
    const integrations = isRecord(body.integrations) ? { ...body.integrations } : {};
    if (github?.length) {
      integrations.github = github;
      delete body.repositoryIds;
      delete body.github;
    }
    if (linear?.length) {
      integrations.linear = linear;
      delete body.linearIntegrationIds;
    }
    body.integrations = integrations;
  },
  wait: {
    default: false,
    path: (_args, _body, result) => prepareOperation(getOperation('getPostGeneration'), { jobId: generationJob(result).id }, {}).path,
    status: generationStatus,
    describe: (result) => `Job ${generationJob(result).id}: ${generationJob(result).status}${
      ((result as { events?: Array<{ type: string }> }).events ?? []).slice(-1)
        .map((event) => ` (${event.type})`).join('')
    }`,
  },
  json: queuedJob,
  render: renderPostGenerate,
  renderError: generationFailure,
});
