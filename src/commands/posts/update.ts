import { Flags } from '@oclif/core';
import { createApiCommand } from '../../cli/api-command';
import { updatePostRequestSchema } from '../../schemas/posts';
import { clearEmpty, success } from '../../utils/content-output';
import { isRecord } from '../../utils/records';

export default createApiCommand('updatePost', {
  description: 'Update a post (title, slug, markdown, status, authors). An empty --slug clears it.',
  bodySchema: updatePostRequestSchema,
  flags: {
    'author-id': Flags.string({
      description: 'Replace the credited authors with these IDs in order. Repeat for several.',
      multiple: true,
      exclusive: ['clear-authors'],
    }),
    'clear-authors': Flags.boolean({ description: 'Remove all credited authors.', exclusive: ['author-id'] }),
  },
  body: (body, flags) => {
    if (flags.slug === 'null') body.slug = 'null';
    clearEmpty(body, ['slug']);
    if (flags['author-id'] !== undefined || flags['clear-authors']) {
      body.metadata = { ...(isRecord(body.metadata) ? body.metadata : {}), authorIds: flags['clear-authors'] ? [] : flags['author-id'] };
    }
  },
  render: (result) => success(`Updated post ${(result as { post: { id: string } }).post.id}.`),
});
