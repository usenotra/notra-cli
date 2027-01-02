import type { Command } from '../cli/core';

export function commandHelp(name: string, command: typeof Command): string {
  const lines: string[] = [];
  const args = Object.entries(command.args ?? {});
  const baseFlags = (Object.getPrototypeOf(command) as typeof Command).baseFlags ?? {};
  const flags = { ...baseFlags, ...(command.flags ?? {}) };
  const usageArgs = args.map(([arg, definition]) => definition.required ? `<${arg}>` : `[${arg}]`).join(' ');
  lines.push(`Usage: <%= config.bin %> ${name}${usageArgs ? ` ${usageArgs}` : ''} [flags]\n`);
  if (command.description) lines.push(`${command.description}\n`);
  if (args.length > 0) {
    lines.push('Arguments:');
    for (const [arg, definition] of args) lines.push(`  ${arg.padEnd(20)} ${definition.description ?? ''}`);
    lines.push('');
  }
  if (Object.keys(flags).length > 0) {
    lines.push('Flags:');
    for (const [flag, definition] of Object.entries(flags)) {
      if (definition.hidden) continue;
      const short = definition.char ? `-${definition.char}, ` : '    ';
      const value = definition.kind === 'boolean' ? '' : ` ${definition.helpValue ?? '<value>'}`;
      lines.push(`${`  ${short}--${flag}${value}`.padEnd(31)} ${definition.description ?? ''}`);
    }
  }
  if (command.examples?.length) {
    lines.push('\nExamples:');
    for (const example of command.examples) {
      const rendered = example.replaceAll('<%= command.id %>', name);
      lines.push(`  ${rendered}`);
    }
  }
  return lines.join('\n');
}
