import { NotraCommand } from '../../../base-command';

export default class WorkflowSteps extends NotraCommand {
  static override description = 'List workflow step types, config fields and branch ports without signing in.';
  protected override requiresFreshAccessToken = false;

  public async run(): Promise<void> {
    await this.parse(WorkflowSteps);
    this.printJson({
      definition: 'Use name, nodes and edges. Optional: description and schedule { frequency: "daily" or "weekly", dayOfWeek: 0 Sunday to 6 Saturday for weekly }.',
      nodes: 'Array of { id, type, title, config?, description?, onError? }. Use unique IDs, start with exactly one core.trigger and connect every step.',
      edges: 'Connect node IDs with { source, target, sourcePort? }. Reference earlier outputs with {{nodes.ID.output.FIELD}}.',
      rule: 'Use { subject, operator, value } with equals, not_equals, gt, gte, lt, lte, contains, exists or in.',
      steps: [
        { type: 'core.trigger', config: {} },
        { type: 'core.if', config: { rule: 'A condition' }, sourcePort: ['true', 'false'] },
        { type: 'core.switch', config: { cases: 'Array of { id, label?, rule }' }, sourcePort: ['case id', 'otherwise'] },
        { type: 'autopilot.compare-visibility', config: { days: '1–90, default 7' } },
        { type: 'autopilot.scan-prompt', config: { promptId: 'Enabled tracked prompt ID', engines: 'Optional array of engine IDs' } },
        { type: 'autopilot.check-links', config: { maxPages: '1–50, default 25', days: '1–90, default 7' } },
        { type: 'autopilot.ask-agent', config: { instructions: 'Text for the agent' } },
        { type: 'autopilot.decide', config: { question: 'A yes or no question' }, sourcePort: ['yes', 'no'] },
        { type: 'autopilot.post-to-slack', config: { message: 'Text to post to the workspace notifications channel' } },
      ],
    });
  }
}
