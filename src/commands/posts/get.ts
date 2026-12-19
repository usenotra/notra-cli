import { Flags } from '@oclif/core';
import { createApiCommand } from '../../cli/api-command';
import type { Post } from '../../types/content';
import { renderPost } from '../../utils/content-output';

const postOf = (result: unknown) => (result as { post: Post | null }).post;

export default createApiCommand('getPost', {
  description: 'Fetch a single post by ID.',
  flags: { markdown: Flags.boolean({ description: 'Print only the post markdown to stdout.' }) },
  notFound: (result, { postId }, flags) => {
    const post = postOf(result);
    if (!post) return `Post ${postId} not found.`;
    if (flags.markdown && post.markdown === null) return 'This post has no Markdown source.';
  },
  text: (result, flags) => (flags.markdown ? postOf(result)?.markdown ?? undefined : undefined),
  render: renderPost,
});
