import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { runCli } from '../src/cli.js';

function createTempConfig(payload: Record<string, unknown>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blackcat-auth-cli-'));
  const file = path.join(dir, 'config.json');
  fs.writeFileSync(file, JSON.stringify(payload, null, 2));
  return file;
}

function captureIO() {
  const logs: string[] = [];
  const errors: string[] = [];
  return {
    io: {
      log: (message: string) => logs.push(message),
      error: (message: string) => errors.push(message),
    },
    logs,
    errors,
  };
}

describe('CLI', () => {
  it('renders config via config:show', async () => {
    const configPath = createTempConfig({
      baseUrl: 'https://cli.example.com',
      clientId: 'cli-id',
      clientSecret: 'cli-secret-value',
      timeoutMs: 5000,
      telemetry: {
        filePath: path.join(os.tmpdir(), 'auth-cli-telemetry.ndjson'),
      },
    });

    const { io, logs } = captureIO();
    const exitCode = await runCli(['config:show', '--config', configPath, '--json'], io);

    expect(exitCode).toBe(0);
    expect(JSON.parse(logs[0]).baseUrl).toBe('https://cli.example.com');
  });

  it('fails security:check when config invalid', async () => {
    const configPath = createTempConfig({
      baseUrl: 'http://weak-host',
      timeoutMs: 1000,
      telemetry: {
        filePath: path.join(os.tmpdir(), 'auth-cli-telemetry.ndjson'),
      },
    });

    const { io, errors } = captureIO();
    const exitCode = await runCli(['security:check', '--config', configPath, '--json', '--no-probe'], io);

    expect(exitCode).toBe(1);
    expect(errors[0]).toContain('Security or integration checks failed');
  });
});
