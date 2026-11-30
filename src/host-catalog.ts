/**
 * The host's builtin provider/model catalog.
 *
 * Pi 1.7 exposes the generated catalog only through the
 * `@earendil-works/pi-ai/providers/all` subpath. omp's legacy-Pi compatibility
 * shim maps the package ROOT instead and re-exports the catalog there as
 * `getBundledProviders` / `getBundledModels`; the subpath import fails to load
 * ("Cannot find package '@earendil-works/pi-ai'"), which takes the WHOLE
 * extension down because the import is static. The subpath is therefore
 * imported lazily and only on a host whose package root does not carry the
 * catalog, so one build runs on both hosts.
 */
import * as piAi from '@earendil-works/pi-ai';
import type { RegistryModel } from './models.ts';

/** Read-only catalog lookup the bridge needs from its host. */
export interface HostCatalog {
  /** Provider ids the host registers itself — the bridge must never shadow them. */
  providerNames(): readonly string[];
  /** The host's builtin rows for one provider id (capability enrichment). */
  models(provider: string): readonly RegistryModel[];
}

type CatalogFn = (...args: unknown[]) => unknown;

const EMPTY: HostCatalog = { providerNames: () => [], models: () => [] };

/** Narrows registry rows (Pi's `Model` / omp's bundled `Model`) to the fields the catalog enriches from. */
function toRegistryModels(value: unknown): readonly RegistryModel[] {
  if (!Array.isArray(value)) return [];
  const rows: RegistryModel[] = [];
  for (const raw of value as readonly unknown[]) {
    if (typeof raw !== 'object' || raw === null || !('id' in raw) || typeof raw.id !== 'string')
      continue;
    const row: RegistryModel = { id: raw.id };
    if ('reasoning' in raw && typeof raw.reasoning === 'boolean') row.reasoning = raw.reasoning;
    if (
      'contextWindow' in raw &&
      typeof raw.contextWindow === 'number' &&
      Number.isFinite(raw.contextWindow)
    ) {
      row.contextWindow = raw.contextWindow;
    }
    if ('maxTokens' in raw && typeof raw.maxTokens === 'number' && Number.isFinite(raw.maxTokens)) {
      row.maxTokens = raw.maxTokens;
    }
    if ('input' in raw && Array.isArray(raw.input)) {
      row.input = raw.input.filter((entry): entry is string => typeof entry === 'string');
    }
    rows.push(row);
  }
  return rows;
}

/** Reads the catalog off one namespace, or `undefined` when it carries none. */
function catalogOf(namespace: Record<string, unknown>): HostCatalog | undefined {
  // omp: the package root re-exports the bundled catalog. Pi: `providers/all` exports the builtin one.
  const { getBundledProviders, getBuiltinProviders, getBundledModels, getBuiltinModels } =
    namespace;
  const providersFn =
    typeof getBundledProviders === 'function'
      ? (getBundledProviders as CatalogFn)
      : typeof getBuiltinProviders === 'function'
        ? (getBuiltinProviders as CatalogFn)
        : undefined;
  if (providersFn === undefined) return undefined;
  const modelsFn =
    typeof getBundledModels === 'function'
      ? (getBundledModels as CatalogFn)
      : typeof getBuiltinModels === 'function'
        ? (getBuiltinModels as CatalogFn)
        : undefined;
  return {
    providerNames: (): readonly string[] => {
      const names = providersFn();
      return Array.isArray(names)
        ? names.filter((entry): entry is string => typeof entry === 'string')
        : [];
    },
    models: (provider: string) =>
      modelsFn === undefined ? [] : toRegistryModels(modelsFn(provider)),
  };
}

/** Copied from the module namespace so a mutation elsewhere cannot hide it. */
const ROOT: Record<string, unknown> = { ...(piAi as unknown as Record<string, unknown>) };

/**
 * Resolves the host catalog once. Prefers the package root (works on omp and
 * on any host that re-exports the catalog) and falls back to Pi's
 * `providers/all` subpath.
 */
async function loadHostCatalog(): Promise<HostCatalog> {
  const root = catalogOf(ROOT);
  if (root !== undefined) return root;
  try {
    // Dynamic import is required, not stylistic: the subpath does not resolve
    // under omp (see the module doc) and a static import would take the whole
    // extension down. esbuild keeps it external via the build config.
    const subpath = (await import('@earendil-works/pi-ai/providers/all')) as unknown as Record<
      string,
      unknown
    >;
    return catalogOf({ ...subpath }) ?? EMPTY;
  } catch {
    // Unknown host: no provider list. The bridge still registers; the caller
    // keeps the statically known provider name (src/index.ts).
    return EMPTY;
  }
}

/**
 * Resolved at module load (top-level await, supported by both hosts' ESM
 * loaders) so the synchronous reserved-provider guard in src/index.ts sees the
 * full host set from the first call.
 */
export const HOST_CATALOG: HostCatalog = await loadHostCatalog();
