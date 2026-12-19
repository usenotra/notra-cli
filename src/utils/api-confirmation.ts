import { API_ACTION_CONFIRMATIONS } from '../constants/api-commands';
import { OPENAPI_OPERATIONS } from '../constants/openapi';
import type { OpenApiOperation } from '../types/openapi';

// Listed actions always ask. `confirm` false skips the question a DELETE asks
// by default; true asks for any other irreversible action.
export function getOperationConfirmation(operation: OpenApiOperation, confirm?: boolean): string | undefined {
  const confirmation = API_ACTION_CONFIRMATIONS[operation.id];
  if (confirmation) return confirmation;
  if (confirm ?? operation.method === 'DELETE') return `${operation.summary}?`;
}

export function getRequestConfirmation(method: string, path: string): string | undefined {
  const normalizedMethod = method.toUpperCase();
  const { pathname } = new URL(path.replace(/^\/+/, ''), 'https://api.usenotra.com/');
  const catalogPath = pathname.replace(/\/+$/, '');
  const operation = OPENAPI_OPERATIONS.find(
    (operation) =>
      operation.method === normalizedMethod &&
      pathTemplateToRegExp(operation.path).test(catalogPath),
  );
  if (operation) return getOperationConfirmation(operation);
  if (normalizedMethod === 'DELETE') return `Send DELETE request to ${pathname}?`;
}

function pathTemplateToRegExp(template: string): RegExp {
  const pattern = template
    .split('/')
    .map((segment) =>
      segment.startsWith('{') && segment.endsWith('}')
        ? '[^/]+'
        : segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    )
    .join('/');
  return new RegExp(`^${pattern}$`);
}
