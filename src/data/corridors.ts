/**
 * Route corridors to build. A corridor is an ordered list of stops; the fetch
 * script asks OSRM to route through them and stores the road geometry.
 *
 * Durations are realistic scheduled times for the corridor (including the slow
 * crawl out of Dhaka), used to assign timestamps along the journey.
 */
export interface CorridorSeed {
  id: string;
  name: string;
  fromStopId: string;
  toStopId: string;
  /** Ordered stop ids, origin first. */
  via: string[];
  typicalDurationMin: number;
  operators: string[];
}

export const CORRIDORS: CorridorSeed[] = [
  {
    id: 'dhaka-chattogram',
    name: 'Dhaka → Chattogram',
    fromStopId: 'dhaka-mohakhali',
    toStopId: 'chattogram-agrabad',
    via: ['dhaka-mohakhali', 'cumilla', 'feni', 'chattogram-oxygen', 'chattogram-agrabad'],
    typicalDurationMin: 330,
    operators: ['Green Line', 'Shohagh', 'Shyamoli', 'ENA', 'S.Alam'],
  },
  {
    id: 'dhaka-sylhet',
    name: 'Dhaka → Sylhet',
    fromStopId: 'dhaka-mohakhali',
    toStopId: 'sylhet',
    via: ['dhaka-mohakhali', 'narsingdi', 'bhairab', 'sylhet'],
    typicalDurationMin: 300,
    operators: ['Green Line', 'Shohagh', 'Shyamoli', 'Hanif'],
  },
  {
    id: 'dhaka-coxsbazar',
    name: "Dhaka → Cox's Bazar",
    fromStopId: 'dhaka-mohakhali',
    toStopId: 'coxsbazar',
    via: ['dhaka-mohakhali', 'cumilla', 'chattogram-oxygen', 'chakaria', 'coxsbazar'],
    typicalDurationMin: 570,
    operators: ['Shyamoli', 'Green Line', 'S.Alam', 'Desh Travels'],
  },
  {
    id: 'dhaka-rajshahi',
    name: 'Dhaka → Rajshahi',
    fromStopId: 'dhaka-gabtoli',
    toStopId: 'rajshahi',
    via: ['dhaka-gabtoli', 'tangail', 'sirajganj', 'bogura', 'rajshahi'],
    typicalDurationMin: 330,
    operators: ['Shohagh', 'Hanif', 'Shyamoli', 'National Travels'],
  },
  {
    id: 'dhaka-khulna',
    name: 'Dhaka → Khulna',
    fromStopId: 'dhaka-gabtoli',
    toStopId: 'khulna',
    via: ['dhaka-gabtoli', 'faridpur', 'rajbari', 'jashore', 'khulna'],
    typicalDurationMin: 390,
    operators: ['Sohag', 'Hanif', 'Shyamoli', 'Sundarban'],
  },
];
