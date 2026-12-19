import { checkedBody, nonEmptyBody, operationBodySchema } from './api-command';

export const createPostRequestSchema = operationBodySchema('createPost').refine(
  (body) => !body.slug || body.contentType === 'blog_post' || body.contentType === 'changelog',
  'Slugs are only accepted for blog posts and changelogs.',
);

export const updatePostRequestSchema = checkedBody(
  nonEmptyBody(operationBodySchema('updatePost').strict()),
);

type GenerationSelectors = {
  repositoryIds?: unknown[];
  linearIntegrationIds?: unknown[];
  integrations?: { github?: unknown[]; linear?: unknown[] };
  github?: { repositories?: unknown[] };
  pullRequest?: unknown;
  selectedItems?: unknown;
};

export const createPostGenerationRequestSchema = checkedBody(
  operationBodySchema('createPostGeneration').strict().superRefine((body, context) => {
    const request = body as GenerationSelectors;
    const github = [request.repositoryIds, request.integrations?.github, request.github?.repositories]
      .filter((items) => items?.length).length;
    const linear = request.linearIntegrationIds?.length || request.integrations?.linear?.length;
    if (github > 1) {
      context.addIssue({
        code: 'custom', path: ['integrations'],
        message: 'Provide only one GitHub source selector: integrations.github, github.repositories, or repositoryIds.',
      });
    }
    if (request.linearIntegrationIds?.length && request.integrations?.linear?.length) {
      context.addIssue({
        code: 'custom', path: ['integrations'],
        message: 'Provide only one Linear source selector: integrations.linear or linearIntegrationIds.',
      });
    }
    if (request.pullRequest && (github || linear || request.selectedItems)) {
      context.addIssue({
        code: 'custom', path: ['pullRequest'],
        message: 'A single pull request cannot be combined with other source selectors or selected items.',
      });
    }
  }),
);
