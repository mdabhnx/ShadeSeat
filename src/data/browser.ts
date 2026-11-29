import { routeSchema } from './schema.js';
import type { Route } from '../domain/types.js';

/**
 * Route geometry is code-split per corridor: only the corridor the visitor
 * selects is ever downloaded, so the initial page stays small even though the
 * cached geometry totals a few hundred kilobytes.
 */
const loaders: Record<string, () => Promise<{ default: unknown }>> = {
  'dhaka-chattogram': () => import('./routes/dhaka-chattogram.json'),
  'dhaka-sylhet': () => import('./routes/dhaka-sylhet.json'),
  'dhaka-coxsbazar': () => import('./routes/dhaka-coxsbazar.json'),
  'dhaka-rajshahi': () => import('./routes/dhaka-rajshahi.json'),
  'dhaka-khulna': () => import('./routes/dhaka-khulna.json'),
};

const cache = new Map<string, Route>();

/** Corridor ids that actually have geometry bundled, for build-time checks. */
export const BUNDLED_ROUTE_IDS: readonly string[] = Object.keys(loaders);

export async function loadRoute(id: string): Promise<Route> {
  const cached = cache.get(id);
  if (cached) return cached;

  const loader = loaders[id];
  if (!loader) throw new Error(`No geometry bundled for route "${id}"`);

  const mod = await loader();
  const parsed = routeSchema.parse(mod.default);
  const route = parsed as Route;

  cache.set(id, route);
  return route;
}
