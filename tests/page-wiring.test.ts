import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');

const indexSource = readFileSync(join(ROOT, 'src/pages/index.astro'), 'utf8');
const tripSource = readFileSync(join(ROOT, 'src/pages/trip.astro'), 'utf8');
const controlsSource = readFileSync(join(ROOT, 'src/components/TripControls.astro'), 'utf8');

const landingScript = readFileSync(join(ROOT, 'src/ui/landing.ts'), 'utf8');
const appScript = readFileSync(join(ROOT, 'src/ui/app.ts'), 'utf8');
const controlsScript = readFileSync(join(ROOT, 'src/ui/trip-controls.ts'), 'utf8');

/** ids declared across the given Astro template strings. */
function declaredIds(...sources: string[]): Set<string> {
  return new Set(
    sources.flatMap((src) => [...src.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]!)),
  );
}

/** ids queried via el<T>('...') across the given client scripts. */
function queriedIds(...sources: string[]): Set<string> {
  return new Set(
    sources.flatMap((src) => [...src.matchAll(/\bel<[^>]*>\('([^']+)'\)/g)].map((m) => m[1]!)),
  );
}

describe('page wiring', () => {
  it('landing page queries only ids that exist in index.astro + TripControls', () => {
    const declared = declaredIds(indexSource, controlsSource);
    const missing = [...queriedIds(landingScript, controlsScript)].filter((id) => !declared.has(id));

    expect(
      missing,
      `landing scripts query ids missing from index.astro: ${missing.join(', ')}`,
    ).toEqual([]);
  });

  it('trip page queries only ids that exist in trip.astro + TripControls', () => {
    const declared = declaredIds(tripSource, controlsSource);
    const missing = [...queriedIds(appScript, controlsScript)].filter((id) => !declared.has(id));

    expect(
      missing,
      `trip scripts query ids missing from trip.astro: ${missing.join(', ')}`,
    ).toEqual([]);
  });

  it('keeps the landing page focused strictly on route intake', () => {
    const landingIds = declaredIds(indexSource, controlsSource);
    expect(landingIds.has('trip-form')).toBe(true);
    expect(landingIds.has('submit-trip')).toBe(true);
    expect(landingIds.has('result')).toBe(false);
    expect(landingIds.has('seatmap')).toBe(false);
  });

  it('starts trip options collapsed on the results page and finds expected controls', () => {
    const declared = declaredIds(tripSource, controlsSource);
    for (const id of [
      'trip-options-details',
      'trip-options-summary',
      'summary-route',
      'summary-meta',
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
      expect(declared.has(id), `trip page is missing #${id}`).toBe(true);
    }

    expect(tripSource).toMatch(/<details\b[^>]*id="trip-options-details"/);
    expect(tripSource).not.toMatch(/<details\b[^>]*id="trip-options-details"[^>]*\bopen\b/);
  });

  it('links to an existing favicon on both pages', () => {
    expect(indexSource).toMatch(/<link[^>]+rel="icon"[^>]+href="\/favicon\.svg"/);
    expect(tripSource).toMatch(/<link[^>]+rel="icon"[^>]+href="\/favicon\.svg"/);
    expect(existsSync(join(ROOT, 'public/favicon.svg'))).toBe(true);
  });
});
