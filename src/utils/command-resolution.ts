import { existsSync } from "node:fs";
import { join } from "node:path";
import type { CommandConstructor, ResolvedCommand } from "../types/cli";
import { GLOBAL_VALUE_FLAGS } from "../constants/cli";

const COMMAND_SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function resolveCommand(
  values: ReadonlyArray<string>,
  commandsRoot: string,
  extension: ".ts" | ".js",
): ResolvedCommand | undefined {
  const candidates = commandCandidates(values);
  for (let length = candidates.length; length > 0; length -= 1) {
    const selected = candidates.slice(0, length);
    if (selected.some(({ value }) => !COMMAND_SEGMENT.test(value))) continue;
    const parts = selected.map(({ value }) => value);
    const file = join(commandsRoot, ...parts) + extension;
    if (existsSync(file)) {
      return {
        file,
        name: parts.join(" "),
        commandIndices: selected.map(({ index }) => index),
      };
    }
  }
  return undefined;
}

export function isCommandTopic(topic: string): boolean {
  return (
    topic === "" ||
    topic.split(" ").every((segment) => COMMAND_SEGMENT.test(segment))
  );
}

export function hasVersionFlag(values: readonly string[], command?: CommandConstructor): boolean {
  const flags = new Map<string, boolean>();
  for (const flag of GLOBAL_VALUE_FLAGS) flags.set(flag, true);
  for (const [name, definition] of Object.entries({ ...command?.baseFlags, ...command?.flags })) {
    const takesValue = definition.kind !== "boolean";
    flags.set(`--${name}`, takesValue);
    if (definition.char) flags.set(`-${definition.char}`, takesValue);
    for (const alias of [...definition.aliases ?? [], ...definition.deprecatedAliases ?? []]) {
      flags.set(`--${alias}`, takesValue);
    }
  }
  for (let i = 0; i < values.length; i++) {
    const token = values[i]!;
    if (token === "--") break;
    if (flags.get(token)) i++;
    else if ((token === "--version" || token === "-v") && !flags.has(token)) return true;
  }
  return false;
}

export function commandCandidates(
  values: ReadonlyArray<string>,
): Array<{ index: number; value: string }> {
  const candidates: Array<{ index: number; value: string }> = [];
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (!value) continue;
    if (GLOBAL_VALUE_FLAGS.some((flag) => value === flag)) {
      index += 1;
      continue;
    }
    if (
      value === "--json" ||
      GLOBAL_VALUE_FLAGS.some((flag) => value.startsWith(`${flag}=`))
    ) {
      continue;
    }
    if (!value.startsWith("-")) candidates.push({ index, value });
  }
  return candidates;
}
