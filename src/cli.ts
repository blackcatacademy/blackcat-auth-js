import process from 'node:process';

import { AuthClient } from './AuthClient';
import { loadAuthConfig } from './config';
import { runSecurityChecks } from './securityChecks';
import { TelemetryReporter, tailTelemetry } from './telemetry';
import { WorkflowRunner } from './workflows';

interface CliOptions {
  config?: string;
  json?: boolean;
  live?: boolean;
  probe?: boolean;
}

interface ParsedArgs {
  options: CliOptions;
  command?: string;
  args: string[];
}

export interface CliIO {
  log: (message: string) => void;
  error: (message: string) => void;
}

const DEFAULT_IO: CliIO = {
  log: (message) => console.log(message),
  error: (message) => console.error(message),
};

export async function runCli(argv: string[] = process.argv.slice(2), io: CliIO = DEFAULT_IO): Promise<number> {
  const { options, command, args } = parseArgs(argv);
  const resolvedCommand = command ?? 'help';
  const config = loadAuthConfig({ configPath: options.config });
  const telemetry = new TelemetryReporter({ filePath: config.telemetry.filePath, tags: { command: resolvedCommand } });
  const client = new AuthClient({ baseUrl: config.baseUrl, defaultHeaders: config.defaultHeaders, telemetry, timeoutMs: config.timeoutMs });
  const workflows = new WorkflowRunner(config, client, telemetry);

  const startedAt = Date.now();
  let exitCode = 0;
  let status: 'ok' | 'error' = 'ok';

  try {
    switch (resolvedCommand) {
      case 'config:show': {
        const summary = summarizeConfig(config);
        io.log(renderOutput(summary, options.json));
        break;
      }
      case 'security:check': {
        const results = await runSecurityChecks({ config, telemetry, probeHealth: options.probe !== false });
        io.log(renderOutput(results, options.json));
        if (results.some((result) => !result.ok && result.severity !== 'info')) {
          exitCode = 1;
        }
        break;
      }
      case 'workflows:list': {
        io.log(renderOutput(workflows.list(), options.json));
        break;
      }
      case 'workflows:show': {
        const scenario = workflows.show(requireArg(args, 0, 'workflow id'));
        if (!scenario) {
          throw new Error(`Workflow ${args[0]} is not configured`);
        }
        io.log(renderOutput(scenario, options.json));
        break;
      }
      case 'workflows:run': {
        const workflowId = requireArg(args.filter((token) => !token.startsWith('--')), 0, 'workflow id');
        const execute = options.live || args.includes('--execute');
        const result = await workflows.run(workflowId, { execute });
        io.log(renderOutput(result, options.json));
        break;
      }
      case 'telemetry:tail': {
        const limitArg = args[0] && !args[0].startsWith('--') ? Number(args[0]) : undefined;
        const events = tailTelemetry(config.telemetry.filePath, limitArg ?? config.telemetry.tailLimit);
        io.log(renderOutput(events, options.json));
        break;
      }
      case 'help':
      default:
        io.log(renderHelp());
        break;
    }
  } catch (error) {
    status = 'error';
    exitCode = 1;
    io.error(`[auth-cli] ${(error as Error).message}`);
  } finally {
    telemetry.emit({ action: 'cli', ok: status === 'ok', meta: { command: resolvedCommand, durationMs: Date.now() - startedAt } });
  }

  return exitCode;
}

if (import.meta.url === `file://${process.argv[1] ?? ''}`) {
  runCli().then(
    (code) => process.exit(code),
    (error) => {
      console.error(error);
      process.exit(1);
    },
  );
}

function parseArgs(argv: string[]): ParsedArgs {
  const options: CliOptions = { probe: true };
  const positionals: string[] = [];

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--config') {
      options.config = argv[index + 1];
      index += 1;
      continue;
    }
    if (token.startsWith('--config=')) {
      options.config = token.split('=')[1];
      continue;
    }
    if (token === '--json') {
      options.json = true;
      continue;
    }
    if (token === '--live') {
      options.live = true;
      continue;
    }
    if (token === '--no-probe') {
      options.probe = false;
      continue;
    }

    positionals.push(token);
  }

  const [command, ...args] = positionals;
  return { options, command, args };
}

function renderOutput(payload: unknown, preferJson?: boolean): string {
  if (preferJson) {
    return JSON.stringify(payload, null, 2);
  }

  if (typeof payload === 'string') {
    return payload;
  }

  return JSON.stringify(payload, null, 2);
}

function summarizeConfig(config: ReturnType<typeof loadAuthConfig>): Record<string, unknown> {
  return {
    baseUrl: config.baseUrl,
    clientId: config.clientId,
    telemetry: config.telemetry,
    integrations: config.integrations,
    workflows: config.workflows.map((workflow) => ({ id: workflow.id, type: workflow.type, description: workflow.description })),
    profile: config.profile,
  };
}

function renderHelp(): string {
  return [
    'BlackCat Auth JS CLI',
    '',
    'Commands:',
    '  config:show            Print resolved config summary',
    '  security:check         Run security + integration checks',
    '  workflows:list         List configured auth workflows',
    '  workflows:show <id>    Show workflow details',
    '  workflows:run <id>     Execute workflow (use --execute or --live to call the API)',
    '  telemetry:tail [n]     Tail CLI telemetry events',
    '',
    'Options:',
    '  --config=path          Override config file path',
    '  --json                 Emit machine-readable JSON',
    '  --live                 Execute workflows against the live API',
    '  --no-probe             Skip HTTP health probe during security:check',
  ].join('\n');
}

function requireArg(args: string[], index: number, label: string): string {
  const value = args[index];
  if (!value) {
    throw new Error(`Missing ${label}`);
  }
  return value;
}
