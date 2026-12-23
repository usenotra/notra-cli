import { CLI } from '../utils/cli-command';
export const WORKSPACE_SELECTION_HINT =
  `Run \`${CLI} workspaces list\` to see your workspaces, then \`${CLI} workspaces use <id|slug>\`, ` +
  'or pass --org <id|slug> / set NOTRA_ORGANIZATION_ID.';
export const WEB_ANALYTICS_ACCESS_HINT =
  'Ask the Notra team to enable `web-analytics` access for this workspace, ' +
  'or pass --org <id|slug> to use a workspace that has it.';
