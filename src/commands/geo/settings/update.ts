import { Errors } from '@oclif/core';
import { createApiCommand } from '../../../cli/api-command';
import { ExitCode } from '../../../constants/exit';
import { getOperation } from '../../../utils/api-command';

const required = getOperation('updateGeoSettings').schema.body?.required ?? [];

export default createApiCommand('updateGeoSettings', {
  description: "Replace a project's GEO settings using a complete settings document.",
  flagAliases: { 'body-file': ['config-file'] },
  body: (body) => {
    const missing = required.filter((field) => body[field] === undefined);
    if (missing.length > 0) {
      throw new Errors.CLIError(`The API requires a complete settings document. Missing: ${missing.join(', ')}.`, { exit: ExitCode.Usage });
    }
  },
});
