import { z } from 'zod';

const latLon = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

export const routeSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    fromStopId: z.string().min(1),
    toStopId: z.string().min(1),
    stops: z
      .array(
        z.object({
          stopId: z.string().min(1),
          atKm: z.number().min(0),
        }),
      )
      .min(2),
    polyline: z
      .array(latLon.extend({ km: z.number().min(0) }))
      .min(2),
    totalKm: z.number().positive(),
    typicalDurationMin: z.number().positive(),
    approximate: z.boolean(),
    operators: z.array(z.string()),
  })
  .superRefine((route, ctx) => {
    for (let i = 1; i < route.polyline.length; i++) {
      const prev = route.polyline[i - 1]!;
      const curr = route.polyline[i]!;
      if (curr.km < prev.km) {
        ctx.addIssue({
          code: 'custom',
          message: `polyline km not monotonic at index ${i} (${prev.km} -> ${curr.km})`,
          path: ['polyline', i, 'km'],
        });
        break;
      }
    }

    let prevStopKm = -1;
    for (const stop of route.stops) {
      if (stop.atKm < prevStopKm) {
        ctx.addIssue({
          code: 'custom',
          message: `stop ${stop.stopId} atKm is out of order`,
          path: ['stops'],
        });
        break;
      }
      prevStopKm = stop.atKm;
    }
  });

export type RouteJson = z.infer<typeof routeSchema>;
