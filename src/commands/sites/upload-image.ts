import { createApiCommand } from '../../cli/api-command';
import { Flags } from '../../cli/core';
import { SITE_IMAGE_MAX_BYTES } from '../../constants/images';
import { uploadSiteImageBodySchema } from '../../schemas/images';
import { CLI } from '../../utils/cli-command';
import { readImageFile } from '../../utils/image-file';

export default createApiCommand('uploadSiteImage', {
  description: `Upload a local file (--file), a public URL or base64 as a Site image, up to 3 MB. Nothing goes live: read \`${CLI} sites branding get\` afterwards for the new revision, then set the printed path with \`${CLI} sites branding update\`.`,
  flags: {
    file: Flags.string({ description: 'Local image file to upload.', exclusive: ['url', 'base64', 'body-file'] }),
  },
  body: (body, flags) => {
    if (typeof flags.file !== 'string') return;
    const { name, bytes } = readImageFile(flags.file, SITE_IMAGE_MAX_BYTES);
    body.base64 = bytes.toString('base64');
    body.fileName ??= name;
  },
  bodySchema: uploadSiteImageBodySchema,
  defaults: { timeout: 70 },
});
