// Commands that call the API without createApiCommand, and what they call.
export const HAND_WRITTEN_COMMANDS: Readonly<Record<string, readonly string[]>> = {
  'geo competitors import': ['importGeoCompetitors'],
  'geo prompts import': ['importGeoPrompts'],
  'geo scans start': ['createGeoScan', 'createGeoPromptScan'],
  'geo traffic rotate-token': ['rotateGeoIngestToken'],
  'geo traffic setup': ['getGeoIngestSetup'],
  'geo traffic token': ['issueGeoIngestToken'],
  'geo visibility competitor-share': ['getGeoVisibilityCompetitorShare'],
};

const NEWSLETTER = 'the Site newsletter is not open to customers yet';
const MEMBERS = 'giving or removing access to the workspace stays in the dashboard';
const VERSIONS = 'post history is read and restored in the editor, next to the current text';
const COLLECTIONS = 'collections are organized in the dashboard; posts list and posts get reach every post';
const HANDOFF = 'needs an agent registration token, which the CLI does not have';
const EVENTS = 'the MCP form of webhooks, with expiring subscriptions; use webhooks endpoints';

// API operations without a command of their own. `api call <operationId>` reaches them all.
export const OPERATIONS_WITHOUT_COMMAND: Readonly<Record<string, string>> = {
  cancelSiteNewsletterEmail: NEWSLETTER,
  getSiteNewsletter: NEWSLETTER,
  getSiteNewsletterEmail: NEWSLETTER,
  listSiteNewsletterEmails: NEWSLETTER,
  sendSiteNewsletterEmail: NEWSLETTER,
  updateSiteNewsletter: NEWSLETTER,
  createInvitation: MEMBERS,
  deleteInvitation: MEMBERS,
  deleteMember: MEMBERS,
  resendInvitation: MEMBERS,
  updateMember: MEMBERS,
  getPostVersion: VERSIONS,
  listPostVersions: VERSIONS,
  restorePostVersion: VERSIONS,
  deletePostCollections: COLLECTIONS,
  getPostCollection: COLLECTIONS,
  listPostCollections: COLLECTIONS,
  renamePostCollection: COLLECTIONS,
  createGeoHandoff: HANDOFF,
  getGeoHandoff: HANDOFF,
  replaceGeoHandoffClaim: HANDOFF,
  subscribeEvents: EVENTS,
  unsubscribeEvents: EVENTS,
  listApiKeys: 'API keys are managed in the dashboard, where they are created',
  renameApiKey: 'API keys are managed in the dashboard, where they are created',
  updateWorkspace: 'the workspace name and logo change once, in the dashboard',
  uploadWorkspaceLogo: 'the workspace name and logo change once, in the dashboard',
  getPricingQuote: 'plan estimates need no workspace; see the pricing page',
  getPublicApiStatus: 'a reachability probe; every command reports an unreachable API',
};
