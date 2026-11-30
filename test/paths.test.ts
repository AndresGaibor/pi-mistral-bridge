// Unit tests for src/paths.ts (where the bridge reads its config and writes
// its debug log). Pure path computation, no filesystem writes.
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CONFIG_FILE_NAME,
  defaultAgentDir,
  defaultDebugLogDir,
  envAgentDir,
  globalConfigDirs,
  projectConfigDirs,
} from '../src/paths.ts';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('config directories', () => {
  it('lists the Pi and the omp global directories, Pi first', () => {
    const home = '/tmp/home';
    expect(globalConfigDirs(home)).toEqual([
      join(home, '.pi', 'agent'),
      join(home, '.omp', 'agent'),
    ]);
  });

  it('appends PI_CODING_AGENT_DIR last, so it wins', () => {
    vi.stubEnv('PI_CODING_AGENT_DIR', '/tmp/env-agent');
    expect(globalConfigDirs('/tmp/home')).toEqual([
      join('/tmp/home', '.pi', 'agent'),
      join('/tmp/home', '.omp', 'agent'),
      '/tmp/env-agent',
    ]);
    expect(envAgentDir()).toBe('/tmp/env-agent');
  });

  it('ignores an empty PI_CODING_AGENT_DIR', () => {
    vi.stubEnv('PI_CODING_AGENT_DIR', '');
    expect(envAgentDir()).toBeUndefined();
    expect(globalConfigDirs('/tmp/home')).toHaveLength(2);
  });

  it('lists the Pi and the omp project directories, Pi first', () => {
    expect(projectConfigDirs('/tmp/project')).toEqual([
      join('/tmp/project', '.pi'),
      join('/tmp/project', '.omp'),
    ]);
  });

  it('names the config file the bridge reads', () => {
    expect(CONFIG_FILE_NAME).toBe('mistral-bridge.json');
  });
});

describe('agent and debug log directories', () => {
  it('uses PI_CODING_AGENT_DIR when it is set', () => {
    vi.stubEnv('PI_CODING_AGENT_DIR', '/tmp/env-agent');
    expect(defaultAgentDir()).toBe('/tmp/env-agent');
    expect(defaultDebugLogDir()).toBe(join('/tmp/env-agent', 'logs', 'mistral-bridge'));
  });

  it('prefers the omp agent directory when it exists', () => {
    const home = mkdtempSync(join(tmpdir(), 'pi-mistral-bridge-paths-'));
    mkdirSync(join(home, '.omp', 'agent'), { recursive: true });
    vi.stubEnv('HOME', home);
    expect(defaultAgentDir()).toBe(join(home, '.omp', 'agent'));
    expect(defaultDebugLogDir()).toBe(join(home, '.omp', 'agent', 'logs', 'mistral-bridge'));
  });

  it('falls back to the Pi agent directory when no omp directory exists', () => {
    const home = mkdtempSync(join(tmpdir(), 'pi-mistral-bridge-paths-'));
    expect(existsSync(join(home, '.omp'))).toBe(false);
    vi.stubEnv('HOME', home);
    expect(defaultAgentDir()).toBe(join(home, '.pi', 'agent'));
  });
});
