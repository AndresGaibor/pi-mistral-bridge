/**
 * Where the bridge reads its config and writes its debug log.
 *
 * Pi keeps its agent directory under `~/.pi/agent`; omp keeps it under
 * `~/.omp/agent`. Both honour `PI_CODING_AGENT_DIR`. The bridge therefore reads
 * EVERY candidate in order (legacy Pi location first, host-native second, the
 * env override last) so a single file keeps working under either host, and the
 * env override always wins. Only the first located file of each scope exists in
 * practice.
 */
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** Pi's agent directory, relative to the home directory. */
export const PI_AGENT_DIR_PARTS = ['.pi', 'agent'] as const;
/** omp's agent directory, relative to the home directory. */
export const OMP_AGENT_DIR_PARTS = ['.omp', 'agent'] as const;
/** Name of the bridge config file inside an agent or project directory. */
export const CONFIG_FILE_NAME = 'mistral-bridge.json';

/** `PI_CODING_AGENT_DIR` when it names a directory (omp and Pi both honour it). */
export function envAgentDir(): string | undefined {
  const value = process.env.PI_CODING_AGENT_DIR;
  return value !== undefined && value !== '' ? value : undefined;
}

/** Global config directories, lowest precedence first. */
export function globalConfigDirs(home: string): string[] {
  const dirs = [join(home, ...PI_AGENT_DIR_PARTS), join(home, ...OMP_AGENT_DIR_PARTS)];
  const env = envAgentDir();
  if (env !== undefined) dirs.push(env);
  return dirs;
}

/** Project config directories, lowest precedence first. */
export function projectConfigDirs(cwd: string): string[] {
  return [join(cwd, '.pi'), join(cwd, '.omp')];
}

/**
 * The agent directory the debug log lives under: `PI_CODING_AGENT_DIR`, else
 * the host-native directory that exists (omp wins when both do), else Pi's.
 */
export function defaultAgentDir(): string {
  const env = envAgentDir();
  if (env !== undefined) return env;
  const home = homedir();
  const ompDir = join(home, ...OMP_AGENT_DIR_PARTS);
  if (existsSync(ompDir)) return ompDir;
  return join(home, ...PI_AGENT_DIR_PARTS);
}

/** `defaultAgentDir()/logs/mistral-bridge` — the redacted JSONL debug log. */
export function defaultDebugLogDir(): string {
  return join(defaultAgentDir(), 'logs', 'mistral-bridge');
}
