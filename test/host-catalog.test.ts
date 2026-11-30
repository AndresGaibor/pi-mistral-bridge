// Unit tests for src/host-catalog.ts (the host's builtin provider/model
// catalog). The catalog is resolved once at module load: from the package
// root when the host re-exports it (omp) and from the `providers/all`
// subpath otherwise (Pi). The subpath import is what broke the extension
// under omp, so the resolution path itself is asserted here.
import { describe, expect, it } from 'vitest';
import { HOST_CATALOG } from '../src/host-catalog.ts';

describe('host catalog', () => {
  it('resolves the host provider names, including the builtin mistral provider', () => {
    const names = HOST_CATALOG.providerNames();
    expect(names).toContain('mistral');
    expect(names).toContain('anthropic');
  });

  it('exposes the builtin rows of a provider', () => {
    const models = HOST_CATALOG.models('mistral');
    expect(models.length).toBeGreaterThan(0);
    expect(models.every((model) => typeof model.id === 'string')).toBe(true);
  });

  it('returns no rows for an unknown provider', () => {
    expect(HOST_CATALOG.models('no-such-provider')).toEqual([]);
  });
});
