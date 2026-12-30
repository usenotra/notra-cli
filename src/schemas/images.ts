import { operationBodySchema } from './api-command';

function withOneSource(id: string) {
  return operationBodySchema(id).refine(
    (body) => Boolean(body.url) !== Boolean(body.base64),
    'Pass exactly one of --file, --url or --base64.',
  );
}

export const uploadSiteImageBodySchema = withOneSource('uploadSiteImage');
export const uploadPostImageBodySchema = withOneSource('uploadPostImage');
