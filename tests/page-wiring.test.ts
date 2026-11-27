import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');

const pageSource = readFileSync(join(ROOT, 'src/pages/index.astro'), 'utf8');
const appSource = readFileSync(join(ROOT, 'src/ui/app.ts'), 'utf8');

/** ids the page actually declares. */
function pageIds(): Set<string> {
  return new Set([...pageSource.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]!));
}

/** ids the client script looks up via el<T>('...'). */
function queriedIds(): Set<string> {
  return new Set([...appSource.matchAll(/\bel<[^>]*>\('([^']+)'\)/g)].map((m) => m[1]!));
}

describe('page wiring', () => {
  /**
   * A typo in an id is invisible to the type checker and to every domain test:
   * the page would build, deploy, and throw at runtime in the browser. This is
   * the cheapest possible guard against that.
   */
  it('queries only ids that exist in the page', () => {
    const declared = pageIds();
    const missing = [...queriedIds()].filter((id) => !declared.has(id));

    expect(missing, `app.ts queries ids missing from index.astro: ${missing.join(', ')}`).toEqual(
      [],
    );
  });

  it('finds the expected controls', () => {
    const declared = pageIds();
    for (const id of [
      'corridor',
      'corridor-trigger',
      'corridor-listbox',
      'from-stop',
      'from-stop-input',
      'from-stop-toggle',
      'from-stop-listbox',
      'to-stop',
      'to-stop-input',
      'to-stop-toggle',
      'to-stop-listbox',
      'swap-stops',
      'when',
      'when-trigger',
      'when-popover',
      'layout',
      'layout-trigger',
      'layout-listbox',
      'verdict',
      'seatmap',
      'seat-detail',
      'timeline',
      'timeline-labels',
      'timeline-duration',
      'best',
      'notes',
      'error',
      'result',
    ]) {
      expect(declared.has(id), `page is missing #${id}`).toBe(true);
    }
  });
});
