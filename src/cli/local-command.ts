import { Command } from './core';
import { hasJsonFlag } from '../utils/json-flag';
import { renderJson } from '../utils/output';
import { toFriendlyError } from '../utils/errors';

/** Base for commands that work on local files without an API key. */
export abstract class LocalCommand extends Command {
  public override async catch(error: unknown): Promise<unknown> {
    if (!hasJsonFlag(this.argv)) throw error;
    const friendly = toFriendlyError(error);
    this.log(renderJson({ error: friendly.message, detail: friendly.detail }));
    process.exit(friendly.exitCode);
  }
}
