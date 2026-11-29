/**
 * Build route geometry from OSRM and cache it as JSON.
 *
 * Run once (or whenever corridors change):  npm run routes:fetch
 *
 * The runtime never calls OSRM. It reads the committed JSON, so the app has no
 * routing API key, no rate limit, and no network dependency at page load.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CORRIDORS } from '../src/data/corridors.js';
import { getStop } from '../src/data/stops.js';
import { haversineM, resample } from '../src/domain/geo.js';
import type { LatLon } from '../src/domain/types.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(HERE, '..', 'src', 'data', 'routes');

/** Uniform spacing of stored geometry. 250 m keeps turn angles honest. */
const STEP_M = 250;

const OSRM = 'https://router.project-osrm.org/route/v1/driving';

interface OsrmResponse {
  code: string;
  routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
}

async function fetchWithRetry(url: string, attempts = 3): Promise<OsrmResponse> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'road-tracker/0.1 (route geometry cache)' },
      });
      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
        lastError = new Error('OSRM rate limited (429)');
        continue;
      }
      if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
      const json = (await res.json()) as OsrmResponse;
      if (json.code !== 'Ok') throw new Error(`OSRM code ${json.code}`);
      return json;
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

/** Nearest point on the polyline to `target`, returned as cumulative km. */
function projectToKm(points: readonly (LatLon & { km: number })[], target: LatLon): number {
  let bestKm = 0;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const p of points) {
    const d = haversineM(p, target);
    if (d < bestDist) {
      bestDist = d;
      bestKm = p.km;
    }
  }

  if (bestDist > 5000) {
    console.warn(`    ! stop is ${(bestDist / 1000).toFixed(1)} km off-route`);
  }
  return Number(bestKm.toFixed(2));
}

async function buildCorridor(seed: (typeof CORRIDORS)[number]): Promise<void> {
  const stops = seed.via.map(getStop);
  const coords = stops.map((s) => `${s.lon},${s.lat}`).join(';');
  const url = `${OSRM}/${coords}?overview=full&geometries=geojson&steps=false`;

  console.log(`  ${seed.id}  (${stops.length} stops)`);

  const json = await fetchWithRetry(url);
  const route = json.routes?.[0];
  if (!route) throw new Error(`${seed.id}: OSRM returned no route`);

  const raw: LatLon[] = route.geometry.coordinates.map(([lon, lat]) => ({ lat, lon }));
  if (raw.length < 2) throw new Error(`${seed.id}: degenerate geometry`);

  const polyline = resample(raw, STEP_M);
  const totalKm = polyline[polyline.length - 1]!.km;

  const stored = {
    id: seed.id,
    name: seed.name,
    fromStopId: seed.fromStopId,
    toStopId: seed.toStopId,
    stops: seed.via.map((stopId) => ({
      stopId,
      atKm: projectToKm(polyline, getStop(stopId)),
    })),
    polyline: polyline.map((p) => ({
      lat: Number(p.lat.toFixed(6)),
      lon: Number(p.lon.toFixed(6)),
      km: Number(p.km.toFixed(3)),
    })),
    totalKm: Number(totalKm.toFixed(2)),
    typicalDurationMin: seed.typicalDurationMin,
    approximate: false,
    operators: seed.operators,
  };

  const file = join(OUT_DIR, `${seed.id}.json`);
  await writeFile(file, `${JSON.stringify(stored, null, 1)}\n`, 'utf8');

  console.log(
    `    → ${totalKm.toFixed(0)} km road, ${polyline.length} points, ` +
      `OSRM est ${(route.duration / 3600).toFixed(1)} h (scheduled ${(seed.typicalDurationMin / 60).toFixed(1)} h)`,
  );
}

async function main(): Promise<void> {
  await mkdir(OUT_DIR, { recursive: true });
  console.log(`Fetching ${CORRIDORS.length} corridors via OSRM…\n`);

  for (const seed of CORRIDORS) {
    try {
      await buildCorridor(seed);
    } catch (err) {
      console.error(`  ✗ ${seed.id}: ${(err as Error).message}`);
      process.exitCode = 1;
    }
    // Be polite to the public demo server.
    await new Promise((r) => setTimeout(r, 1200));
  }

  console.log('\nDone. Geometry cached in src/data/routes/');
}

await main();
