import { NotraCommand } from '../../../base-command';
import { CLI } from '../../../utils/cli-command';

export default class WorkflowSteps extends NotraCommand {
  static override description = 'List workflow step types, settings, outputs and branch ports without signing in.';
  protected override requiresFreshAccessToken = false;

  public async run(): Promise<void> {
    await this.parse(WorkflowSteps);
    this.printJson({
      definition: 'Use name, nodes and edges. Optional: description and schedule { frequency: "daily" or "weekly", dayOfWeek: 0 Sunday to 6 Saturday for weekly }.',
      nodes: 'Array of { id, type, title, config?, description?, onError? }. Use unique IDs, start with exactly one core.trigger and connect every step.',
      edges: 'Connect node IDs with { source, target, sourcePort? }. Reference earlier outputs with {{nodes.ID.output.FIELD}}.',
      rule: 'Use { subject, operator, value } with equals, not_equals, gt, gte, lt, lte, contains, exists or in. Use a full {{nodes.ID.output.FIELD}} reference for subject, never a bare field name. Replace ID with the source node ID.',
      steps: [
        { type: 'core.trigger', config: {}, output: ['startedAt', 'trigger', 'input'] },
        { type: 'core.if', config: { rule: 'A condition' }, sourcePort: ['true', 'false'], output: ['port'] },
        { type: 'core.switch', config: { cases: 'Array of { id, label?, rule }' }, sourcePort: ['case id', 'otherwise'], output: ['port'] },
        {
          type: 'autopilot.compare-visibility',
          config: { days: '1–90, default 7' },
          output: ['days', 'checks', 'mentions', 'mentionRate', 'leader', 'behind', 'competitors', 'summary'],
          hint: 'For a competitor getting more mentions, use this core.if rule with the comparison node ID instead of geo.',
          exampleRule: { subject: '{{nodes.geo.output.behind}}', operator: 'equals', value: true },
        },
        {
          type: 'autopilot.scan-prompt',
          config: { promptId: `Enabled tracked prompt ID from \`${CLI} geo prompts list <projectId>\``, engines: 'Optional array of engine IDs' },
          output: ['scanId', 'status', 'finished', 'prompt', 'engines', 'checks', 'mentions', 'noMentions', 'mentionRate', 'results', 'summary'],
          hint: 'noMentions is true only for a completed scan with answers and zero mentions.',
        },
        {
          type: 'autopilot.check-links',
          config: { maxPages: '1–50, default 25', days: '1–90, default 7' },
          output: ['site', 'pagesChecked', 'linksChecked', 'brokenCount', 'broken', 'unreachableCount', 'unreachable', 'missingPages', 'summary', 'report'],
          hint: 'Use the link check node ID instead of links in this core.if rule. Send {{nodes.links.output.report}} to Slack for the summary and lists.',
          exampleRule: { subject: '{{nodes.links.output.brokenCount}}', operator: 'gt', value: 0 },
        },
        { type: 'autopilot.ask-agent', config: { instructions: 'Text for the agent' }, output: ['text'] },
        { type: 'autopilot.decide', config: { question: 'A yes or no question' }, sourcePort: ['yes', 'no'], output: ['answer', 'reason'] },
        { type: 'autopilot.post-to-slack', config: { message: 'Text to post to the workspace notifications channel' }, output: ['delivered'] },
      ],
    });
  }
}
