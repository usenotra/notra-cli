import { describe, expect, expectTypeOf, spyOn, test } from 'bun:test';
import { Args, Command, Errors, Flags, parseArgv } from './core';

class TypedCommand extends Command {
  static override args = {
    id: Args.string({ required: true }),
    format: Args.string({ options: ['json', 'markdown'] as const }),
  };

  static override flags = {
    limit: Flags.integer({ default: 10 }),
    tag: Flags.string({ multiple: true, default: [] }),
    force: Flags.boolean({}),
  };

  public values() {
    return this.parse(TypedCommand);
  }

  public async run(): Promise<void> {}
}

describe('parseArgv', () => {
  test('parses positional arguments and typed flags', () => {
    const result = parseArgv(
      ['project_1', '--limit', '20', '--tag=a,b', '--tag', 'c', '--no-enabled'],
      { projectId: Args.string({ required: true }) },
      {
        limit: Flags.integer({ min: 1, max: 100 }),
        tag: Flags.string({ multiple: true, delimiter: ',' }),
        enabled: Flags.boolean({ allowNo: true, default: true }),
      },
    );

    expect(result.args).toEqual({ projectId: 'project_1' });
    expect(result.flags).toEqual({ limit: 20, tag: ['a', 'b', 'c'], enabled: false });
  });

  test('takes IDs that start with "-" as arguments, short flags still work', () => {
    const args = { postId: Args.string({ required: true }), threadId: Args.string({ required: true }) };
    const flags = { yes: Flags.boolean({ char: 'y' }) };
    expect(parseArgv(['-ajiifqoU4_73jzw8lxvl', '-y', '-t1x'], args, flags)).toEqual({
      args: { postId: '-ajiifqoU4_73jzw8lxvl', threadId: '-t1x' },
      flags: { yes: true },
    });
    expect(parseArgv(['--', '-y'], { postId: Args.string({ required: true }) }, flags).args)
      .toEqual({ postId: '-y' });
    // With every argument taken, an unknown single-dash token is still a typo.
    expect(() => parseArgv(['post_1', '-x'], { postId: Args.string({ required: true }) }, flags))
      .toThrow('put it after --');
  });

  test('rejects missing required values and invalid options', () => {
    expect(() =>
      parseArgv([], { projectId: Args.string({ required: true }) }, {}),
    ).toThrow(Errors.CLIError);
    expect(() =>
      parseArgv(['--sort', 'sideways'], {}, {
        sort: Flags.string({ options: ['asc', 'desc'] }),
      }),
    ).toThrow('Expected one of: asc, desc');
  });

  test('enforces mutually exclusive flags', () => {
    expect(() =>
      parseArgv(['--file', 'input.json', '--name', 'test'], {}, {
        file: Flags.string({ exclusive: ['name'] }),
        name: Flags.string(),
      }),
    ).toThrow('--file cannot be used with --name');
  });

  test('recognizes explicitly named no-prefix flags without negating them', () => {
    expect(parseArgv(['--no-browser'], {}, {
      'no-browser': Flags.boolean(),
    }).flags).toEqual({ 'no-browser': true });
    expect(() => parseArgv(['--no-browser'], {}, {
      browser: Flags.boolean(),
    })).toThrow('does not support');
  });

  test('infers command argument and flag types', async () => {
    const result = await new TypedCommand(['item_1', 'markdown', '--tag', 'news']).values();
    expectTypeOf(result.args.id).toEqualTypeOf<string>();
    expectTypeOf(result.args.format).toEqualTypeOf<'json' | 'markdown' | undefined>();
    expectTypeOf(result.flags.limit).toEqualTypeOf<number>();
    expectTypeOf(result.flags.tag).toEqualTypeOf<string[]>();
    expectTypeOf(result.flags.force).toEqualTypeOf<boolean | undefined>();
    expect(result.args).toEqual({ id: 'item_1', format: 'markdown' });
    expect(result.flags.limit).toBe(10);
    expect(result.flags.tag).toEqual(['news']);
    expect('force' in result.flags).toBe(false);
  });
  test('rejects a flag given without the flag it depends on', () => {
    const flags = { only: Flags.boolean(), url: Flags.string({ dependsOn: ['only'] }) };
    expect(() => parseArgv(['--url', 'https://acme.com'], {}, flags)).toThrow('--url requires --only.');
    expect(() => parseArgv(['--only=false', '--url', 'https://acme.com'], {}, flags)).toThrow('--url requires --only.');
    expect(parseArgv(['--only', '--url', 'https://acme.com'], {}, flags).flags).toEqual({ only: true, url: 'https://acme.com' });
  });
  test('resolves long flag aliases to the canonical flag', () => {
    const flags = { org: Flags.string({ aliases: ['organization-id'] }) };
    expect(parseArgv(['--organization-id', 'acme'], {}, flags).flags).toEqual({ org: 'acme' });
    expect(parseArgv(['--organization-id=acme', '--org', 'beta'], {}, flags).flags).toEqual({ org: 'beta' });
    const toggle = { color: Flags.boolean({ aliases: ['colour'], allowNo: true }) };
    expect(parseArgv(['--no-colour'], {}, toggle).flags).toEqual({ color: false });
  });
  test('accepts deprecated aliases with a warning that names the new flag', () => {
    const write = spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      const flags = {
        'body-file': Flags.string({ deprecatedAliases: ['config-file'] }),
        enabled: Flags.boolean({ deprecatedAliases: ['on'], allowNo: true }),
      };
      expect(parseArgv(['--config-file=a.json', '--no-on'], {}, flags).flags).toEqual({ 'body-file': 'a.json', enabled: false });
      expect(write.mock.calls.map(([line]) => line)).toEqual([
        'Warning: --config-file is deprecated. Use --body-file.\n',
        'Warning: --on is deprecated. Use --enabled.\n',
      ]);
      write.mockClear();
      parseArgv(['--body-file', 'a.json'], {}, flags);
      expect(write).not.toHaveBeenCalled();
    } finally {
      write.mockRestore();
    }
  });
});
