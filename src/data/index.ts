import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { routeSchema } from './schema.js';
import type { Route } from '../domain/types.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROUTE_DIR = join(HERE, 'routes');

let cache: Promise<Route[]> | null = null;

/**
 * Load and validate every cached route. Validation runs on load so a bad
 * geometry file fails loudly at the boundary rather than producing plausible
 * but wrong seat advice.
 */
export async function loadRoutes(): Promise<Route[]> {
  cache ??= (async () => {
    const files = (await readdir(ROUTE_DIR)).filter((f) => f.endsWith('.json'));
    const routes: Route[] = [];

    for (const file of files) {
      const raw = await readFile(join(ROUTE_DIR, file), 'utf8');
      const parsed = routeSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        throw new Error(
          `Invalid route file ${file}:\n${parsed.error.issues
            .map((i) => `  ${i.path.join('.')}: ${i.message}`)
            .join('\n')}`,
        );
      }
      routes.push(parsed.data as Route);
    }

    routes.sort((a, b) => a.name.localeCompare(b.name));
    return routes;
  })();

  return cache;
}

export async function getRoute(id: string): Promise<Route> {
  const routes = await loadRoutes();
  const hit = routes.find((r) => r.id === id);
  if (!hit) {
    throw new Error(`Unknown route "${id}". Available: ${routes.map((r) => r.id).join(', ')}`);
  }
  return hit;
}
