import type { JSONSchema } from 'zod/v4/core';

// Query parameters an API supports but its published OpenAPI document leaves
// out. Fed through normal parameter generation and validation. Empty while the
// spec covers every parameter the CLI sends.
export const API_QUERY_PARAMETER_SCHEMAS: Readonly<Record<string, Record<string, JSONSchema.JSONSchema>>> = {};

export const API_ACTION_CONFIRMATIONS: Readonly<Record<string, string>> = {
  dismissGeoPromptSuggestion: 'Dismiss this prompt suggestion? It cannot be brought back.',
  dismissGeoNameCollision: 'Dismiss this name collision? Future scans will not suggest this domain again.',
  createGeoPromptScan: 'Rescan this GEO prompt? It uses AI credits.',
  approveGeoContentBrief: 'Approve this GEO content brief and start the writer? It uses AI credits.',
  generateGeoPersonas: 'Generate GEO personas? This uses AI credits and can replace an existing persona.',
  restoreGeoPersona: 'Restore this GEO persona? It will count toward the project limit but stay disabled for scans.',
  runGeoPersona: 'Run this GEO persona now? It uses AI credits.',
  runSchedule: 'Run this schedule now? Generation uses AI credits, and auto-publish schedules publish the result.',
  startAutopilotRun: 'Run Autopilot now? It uses AI credits and can open pull requests under your current approval settings.',
  stopAutopilotRun: 'Stop this Autopilot run? Changes it already made will remain.',
  updateAutopilotSettings: 'Change Autopilot settings? Automatic approvals can publish without review. Slack "me" sends a welcome DM. Resetting setup pauses Autopilot.',
  setAutopilotWorkflowEnabled: 'Change this workflow schedule? Enabling it can spend AI credits and change connected services.',
  writeAutopilotFinding: 'Write this finding now? It uses AI credits and opens a pull request.',
  requestAutopilotChanges: 'Request changes? The pull request gets a comment naming you, and Autopilot uses AI credits to change the branch.',
  mergeAutopilotFinding: "Merge this finding's pull request on GitHub? That publishes it.",
  dismissAutopilotFinding: 'Dismiss this finding? An open pull request is closed, and a reason that states a preference becomes a standing rule.',
  holdAutopilotFinding: 'Hold automatic publishing for this finding? A person will have to merge its pull request.',
  addAutopilotRule: 'Add this standing rule? It will apply to every future Autopilot run.',
  startAutopilotWorkflowRun: 'Run this custom workflow now? It can use AI credits and act on connected services.',
  sendOutreachPitch: 'Send this pitch? It emails a real person from your connected mailbox, now or at --send-at.',
  deleteOutreachPitch: 'Delete this pitch? It will not be sent, and the page will not be pitched again.',
  disconnectOutreachMailbox: 'Disconnect the outreach mailbox? Scheduled pitches go back to drafts.',
  publishSite: 'Publish this site design? It commits to the production branch and deploys the live site.',
  startSiteDeployment: 'Deploy this site? The build can go live on production.',
  redeploySiteDeployment: 'Rebuild this deployment? A production deployment can go live.',
  createChat: 'Start this chat? It uses AI credits, and agent tools may modify data or external services.',
  postChatMessage: 'Send this chat message or approval? It uses AI credits, and agent tools may modify data or external services.',
  createAgentSession: 'Start this agent session? It uses AI credits, and agent tools may modify data or external services.',
  sendAgentSessionMessage: 'Continue this agent session? It uses AI credits, and agent tools may modify data or external services.',
  updateSiteSettings: 'Change these Site settings? A new repository or branch rebuilds the Site, and turning off hosted pages sends visitors to your frontend.',
  setGeoSearchConsoleData: 'Change Google Search data for this project? Turning it off drops its pending Search Console suggestions and keywords.',
  translateGeoPrompts: 'Translate prompts now? It uses AI credits.',
  disconnectGeoSearchConsole: 'Disconnect Google Search Console for the whole workspace? Reconnecting needs the dashboard.',
  disconnectGeoBingWebmaster: 'Disconnect Bing Webmaster Tools for the whole workspace? Reconnecting needs the dashboard.',
  createAlert: 'Create this alert? It sends to Slack, email or webhooks whenever it fires.',
  updateAlert: 'Replace this alert? Its name, source and destinations become exactly what you pass.',
  selectGeoSearchConsoleProperty: 'Use this Search Console property for the project? It replaces the current one and syncs its data now.',
  deleteAlert: 'Delete this alert? It stops sending and cannot be restored.',
  deleteGeoProduct: 'Delete this product? Its prompts stay tracked.',
  resetGeoPromptTranslation: "Drop your edited translation? Scans go back to Notra's translation.",
};
