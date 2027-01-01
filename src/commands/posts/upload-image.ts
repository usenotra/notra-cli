import { createApiCommand } from '../../cli/api-command';
import { Flags } from '../../cli/core';
import { POST_IMAGE_MAX_BYTES } from '../../constants/images';
import { uploadPostImageBodySchema } from '../../schemas/images';
import { readImageFile } from '../../utils/image-file';

export default createApiCommand('uploadPostImage', {
  description: 'Upload a local file (--file), a public URL or base64 as a post image, up to 20 MB (no SVG), and print its public URL.',
  flags: {
    file: Flags.string({ description: 'Local image file to upload.', exclusive: ['url', 'base64', 'body-file'] }),
  },
  form: (flags) => {
    if (typeof flags.file !== 'string') return undefined;
    const { name, bytes } = readImageFile(flags.file, POST_IMAGE_MAX_BYTES);
    const form = new FormData();
    form.set('file', new Blob([bytes]), name);
    return form;
  },
  bodySchema: uploadPostImageBodySchema,
  defaults: { timeout: 120 },
});
