# Road Tracker

Pick a bus route and departure time in Bangladesh, and find out which side of the
cabin will be in shade.

Travelling Dhaka → Chattogram at 3:30pm puts the sun on the right side for most of
the journey. Leaving at 7am inverts it. Most people find this out the hard way,
forty minutes in, with the curtain already at its last hook.

## The idea in one paragraph

The sun has a compass bearing; the bus has a heading. Subtract one from the other
and you get a signed angle saying whether the sun is ahead, behind, left or right
of the cabin. Sample that along the road geometry at the times the bus will
actually be there, and you can say which side gets sun and for how long. Then map
that onto a seat plan. That's the whole product.

## Why low sun is worse than high sun — the part that matters

The naive rule is "the sunward side is bad". That's wrong, and getting it right is
what makes the advice worth trusting.

Sunlight enters a side window and lands some horizontal distance into the cabin:

```
depth = windowBandHeight / tan(elevation)
```

With a 1.0 m glazing band:

| Sun elevation | Light reaches |
| ------------- | ------------- |
| 80° (near noon) | 0.18 m — only the window seat's shoulder |
| 45° | 1.0 m — the window seat and armrest |
| 25° | 2.14 m — across the aisle |
| 10° | 5.67 m — the entire cabin |

So a high midday sun only cooks the two window seats, but the 10–25° sun of a
Bangladeshi late afternoon floods the whole width of a 2+2 coach. This model is
why the tool can tell you that on some trips *only the window seats are bad* and
on others *the entire side is bad*.

Consequences encoded in `src/domain/comfort.ts`:

- **Window seats are not automatically the problem.** At low sun the aisle seat
  is just as lit as the window seat.
- **Noon is not the worst case.** Mid-afternoon is.
- **The best seat is usually a mid-cabin seat on the shaded side** — it gets the
  smoothest ride and the view without the sun.

## Architecture

```
src/
  domain/            pure functions, no I/O, no DOM
    geo.ts           bearings, haversine, polyline resampling
    solar.ts         sun azimuth/altitude (astronomy-engine)
    layout.ts        seat maps: 2+2, 2+1, 3+2, sleeper
    trip.ts          sample the route in space and time
    comfort.ts       the physics: exposure, scoring, segments, verdict
    route.ts         slice a corridor between two stops
  data/
    stops.ts         curated Bangladesh boarding points
    corridors.ts     corridor definitions (stop order, scheduled duration)
    routes/*.json    road geometry, generated — do not hand-edit
    schema.ts        zod validation used at every trust boundary
  ui/                vanilla-TS DOM rendering
  pages/index.astro  the single page
scripts/
  fetch-routes.ts    one-off OSRM fetch → src/data/routes/*.json
  cli.ts             headless harness for the engine
```

The domain layer is deliberately free of I/O so the same code runs in Node (CLI,
tests) and in the browser. The Astro page ships no framework runtime.

## Commands

```bash
pnpm install         # pnpm is the only supported package manager

pnpm dev             # local dev server
pnpm build           # static site into dist/
pnpm verify          # typecheck + tests + astro check + build

pnpm test            # 77 tests: physics, data integrity, and the browser app itself
pnpm brain --route dhaka-chattogram --at 2025-06-21T15:30
pnpm brain --route dhaka-chattogram --from dhaka-mohakhali --to cumilla --at 2025-06-21T07:00
pnpm routes:fetch    # re-fetch road geometry from OSRM (needs network)
```

The CLI prints the verdict, the sun timeline, and a heat-mapped seat plan:

```
  Sit on the LEFT. The right side takes sun for 38% of the journey versus 17% on the left.

  Best seats:  6B (96%), 7B (96%), 6A (96%), 7A (96%), 5B (92%), 8B (92%)
  Avoid:       1D (62%), 12D (62%), 1C (62%)
```

## Model assumptions, stated plainly

These are the places the answer can be wrong, in rough order of impact:

1. **Constant average speed.** Time is assigned as `departure + duration ×
   fractionOfDistance`. Real trips crawl out of Dhaka and fly on the highway. The
   error is unbiased over a whole trip but smears the timeline near the ends.
2. **Sunset/sunrise is exact; weather is ignored.** No cloud cover, no rain.
3. **Curtains and tinting are ignored.** AC coaches mitigate a lot of this in
   practice.
4. **No shade from trees, hills or buildings.**
5. **Window band is a fixed 1.0 m** at the same height in every coach.
6. **Seat layouts are generic**, not per-operator. A Green Line 2+2 and a Shohagh
   2+2 may differ in row count and seat pitch.

## Data provenance

- Road geometry: © OpenStreetMap contributors, ODbL, routed via the public OSRM
  demo server and cached into `src/data/routes/`. The runtime never calls OSRM.
- Solar position: [Astronomy Engine](https://github.com/cosinekitty/astronomy),
  MIT.
- Stop coordinates are hand-curated boarding points, not district centroids.

## Scope

Bangladesh only. Fixed UTC+6 with no DST, which removes an entire class of bugs.
